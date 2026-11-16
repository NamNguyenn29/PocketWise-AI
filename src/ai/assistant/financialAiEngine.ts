import { Transaction } from '../../domain/entities/transaction';
import { MonthlyIncome } from '../../domain/entities/income';
import { Budget } from '../../domain/entities/budget';
import { computeMonthlySummary, MonthlyFinancialSummary } from '../../domain/services/financialMath.service';
import { compareEquivalentPeriods, MonthOverMonthComparison } from '../../domain/services/budgetMath.service';
import { DEFAULT_CATEGORIES } from '../../domain/constants/categories';
import { formatVND } from '../../shared/utils/currency';

export type AiIntent =
  | 'category_spend'
  | 'budget_status'
  | 'savings_advice'
  | 'daily_average'
  | 'top_expenses'
  | 'mom_comparison'
  | 'overall_summary'
  | 'health_score'
  | 'unknown';

export type AiResponse = {
  intent: AiIntent;
  replyText: string;
  evidenceText: string;
  suggestions: string[];
  score?: number;
};

export class FinancialAiEngine {
  /**
   * Parse user query and generate rich financial intelligence response
   */
  static processQuery(
    query: string,
    selectedMonth: string,
    income: MonthlyIncome | null,
    budgets: Budget[],
    transactions: Transaction[],
    language: 'vi' | 'en' = 'vi'
  ): AiResponse {
    const qLower = query.toLowerCase().trim();
    const summary = computeMonthlySummary(selectedMonth, income, transactions);

    // Compute previous month
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const prevMonthNum = month === 1 ? 12 : month - 1;
    const prevYearNum = month === 1 ? year - 1 : year;
    const prevMonthString = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;
    const mom = compareEquivalentPeriods(selectedMonth, prevMonthString, transactions);

    const monthTransactions = transactions.filter(
      (t) => !t.deletedAt && t.transactionDate.startsWith(selectedMonth)
    );

    // 1. Intent Detection
    const intent = this.detectIntent(qLower);

    switch (intent) {
      case 'category_spend':
        return this.handleCategorySpend(qLower, summary, monthTransactions, selectedMonth, language);

      case 'budget_status':
        return this.handleBudgetStatus(budgets, summary, selectedMonth, language);

      case 'savings_advice':
        return this.handleSavingsAdvice(summary, budgets, selectedMonth, language);

      case 'daily_average':
        return this.handleDailyAverage(summary, selectedMonth, language);

      case 'top_expenses':
        return this.handleTopExpenses(monthTransactions, selectedMonth, language);

      case 'mom_comparison':
        return this.handleMomComparison(mom, selectedMonth, prevMonthString, language);

      case 'health_score':
        return this.handleHealthScore(summary, budgets, selectedMonth, language);

      case 'overall_summary':
      case 'unknown':
      default:
        return this.handleOverallSummary(summary, selectedMonth, language);
    }
  }

  private static detectIntent(q: string): AiIntent {
    if (
      q.includes('ăn uống') ||
      q.includes('mua sắm') ||
      q.includes('đi lại') ||
      q.includes('xăng') ||
      q.includes('danh mục') ||
      q.includes('từng mục') ||
      q.includes('food') ||
      q.includes('shopping') ||
      q.includes('transport') ||
      q.includes('category')
    ) {
      return 'category_spend';
    }

    if (
      q.includes('ngân sách') ||
      q.includes('vượt ngân sách') ||
      q.includes('lố') ||
      q.includes('budget') ||
      q.includes('limit') ||
      q.includes('overbudget')
    ) {
      return 'budget_status';
    }

    if (
      q.includes('tiết kiệm') ||
      q.includes('tiết kiệm thêm') ||
      q.includes('lời khuyên') ||
      q.includes('gợi ý') ||
      q.includes('tư vấn') ||
      q.includes('cắt giảm') ||
      q.includes('save') ||
      q.includes('saving') ||
      q.includes('advice') ||
      q.includes('tip')
    ) {
      return 'savings_advice';
    }

    if (
      q.includes('mỗi ngày') ||
      q.includes('trung bình ngày') ||
      q.includes('bình quân') ||
      q.includes('daily') ||
      q.includes('average per day')
    ) {
      return 'daily_average';
    }

    if (
      q.includes('lớn nhất') ||
      q.includes('nhiều nhất') ||
      q.includes('top') ||
      q.includes('khoản chi to') ||
      q.includes('highest') ||
      q.includes('largest') ||
      q.includes('most spent')
    ) {
      return 'top_expenses';
    }

    if (
      q.includes('tháng trước') ||
      q.includes('so sánh') ||
      q.includes('so với') ||
      q.includes('cùng kỳ') ||
      q.includes('previous month') ||
      q.includes('compare') ||
      q.includes('mom')
    ) {
      return 'mom_comparison';
    }

    if (
      q.includes('điểm') ||
      q.includes('sức khỏe') ||
      q.includes('đánh giá') ||
      q.includes('score') ||
      q.includes('health') ||
      q.includes('grade')
    ) {
      return 'health_score';
    }

    return 'overall_summary';
  }

  private static handleCategorySpend(
    q: string,
    summary: MonthlyFinancialSummary,
    transactions: Transaction[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    // Check if user asked about a specific category
    let targetCat = DEFAULT_CATEGORIES.find(
      (c) => q.includes(c.name.toLowerCase()) || q.includes(c.id.replace('cat_', ''))
    );

    if (targetCat) {
      const spent = summary.categoryExpenses[targetCat.id] || 0;
      const count = transactions.filter((t) => t.categoryId === targetCat!.id).length;
      const ratio = summary.totalExpense > 0 ? ((spent / summary.totalExpense) * 100).toFixed(1) : '0';

      const reply =
        lang === 'vi'
          ? `Chi tiêu cho "${targetCat.name}" trong tháng ${month} là ${formatVND(spent)} (${ratio}% tổng chi tiêu), với ${count} giao dịch ghi nhận.`
          : `Spending for "${targetCat.name}" in ${month} is ${formatVND(spent)} (${ratio}% of total), across ${count} transactions.`;

      return {
        intent: 'category_spend',
        replyText: reply,
        evidenceText: `Dữ liệu từ danh mục ${targetCat.name} (${month}).`,
        suggestions: [
          'Các danh mục khác thì sao?',
          'Gợi ý cách cắt giảm chi tiêu',
          'Tôi có bị lố ngân sách không?',
        ],
      };
    }

    // General category breakdown
    const sorted: [string, number][] = Object.entries(summary.categoryExpenses).sort(
      (a, b) => Number(b[1]) - Number(a[1])
    );
    if (sorted.length === 0) {
      return {
        intent: 'category_spend',
        replyText:
          lang === 'vi'
            ? `Tháng ${month} chưa ghi nhận giao dịch chi tiêu theo danh mục nào.`
            : `No category spending recorded for ${month} yet.`,
        evidenceText: `Kỳ báo cáo: ${month}.`,
        suggestions: ['Ghi nhận giao dịch mới', 'Tổng quan tài chính'],
      };
    }

    const topList = sorted
      .slice(0, 3)
      .map(([catId, amount]) => {
        const catName = DEFAULT_CATEGORIES.find((c) => c.id === catId)?.name || 'Khác';
        const numAmount = Number(amount);
        const pct = ((numAmount / summary.totalExpense) * 100).toFixed(0);
        return `• ${catName}: ${formatVND(numAmount)} (${pct}%)`;
      })
      .join('\n');

    const reply =
      lang === 'vi'
        ? `Top các danh mục chi tiêu lớn nhất trong tháng ${month}:\n${topList}`
        : `Top expense categories in ${month}:\n${topList}`;

    return {
      intent: 'category_spend',
      replyText: reply,
      evidenceText: `Tổng hợp từ ${summary.transactionCount} giao dịch (${month}).`,
      suggestions: [
        'Khoản chi nào lớn nhất?',
        'Cách tối ưu chi tiêu ăn uống',
        'Tôi có thể tiết kiệm bao nhiêu?',
      ],
    };
  }

  private static handleBudgetStatus(
    budgets: Budget[],
    summary: MonthlyFinancialSummary,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    if (budgets.length === 0) {
      return {
        intent: 'budget_status',
        replyText:
          lang === 'vi'
            ? `Bạn chưa thiết lập ngân sách nào cho tháng ${month}. Hãy vào mục Ngân sách để đặt hạn mức chi tiêu nhé!`
            : `No budgets set for ${month} yet. Visit the Budget screen to set spending limits!`,
        evidenceText: `Kỳ kiểm tra: ${month}.`,
        suggestions: ['Thiết lập ngân sách mới', 'Xem tổng quan thu chi'],
      };
    }

    const overBudgets: string[] = [];
    let totalBudgetLimit = 0;

    for (const b of budgets) {
      totalBudgetLimit += b.limitAmount;
      const spent = summary.categoryExpenses[b.categoryId] || 0;
      if (spent > b.limitAmount) {
        const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || 'Khác';
        const over = spent - b.limitAmount;
        overBudgets.push(`• ${catName}: vượt ${formatVND(over)} (Đã tiêu ${formatVND(spent)} / Hạn mức ${formatVND(b.limitAmount)})`);
      }
    }

    let reply = '';
    if (overBudgets.length > 0) {
      reply =
        lang === 'vi'
          ? `⚠️ Cảnh báo: Bạn đang vượt ngân sách ở ${overBudgets.length} danh mục trong tháng ${month}:\n${overBudgets.join('\n')}\nHãy cân nhắc thắt chặt chi tiêu trong các ngày tới!`
          : `⚠️ Warning: You exceeded budget in ${overBudgets.length} categories for ${month}:\n${overBudgets.join('\n')}`;
    } else {
      reply =
        lang === 'vi'
          ? `🎉 Tuyệt vời! Tất cả các danh mục chi tiêu trong tháng ${month} đều nằm trong hạn mức ngân sách an toàn. Tổng hạn mức: ${formatVND(totalBudgetLimit)}.`
          : `🎉 Great! All category spendings in ${month} are within your budget limits. Total budget: ${formatVND(totalBudgetLimit)}.`;
    }

    return {
      intent: 'budget_status',
      replyText: reply,
      evidenceText: `Đã đối soát ${budgets.length} ngân sách so với chi tiêu thực tế (${month}).`,
      suggestions: ['Lời khuyên tiết kiệm', 'Trung bình mỗi ngày tiêu bao nhiêu?', 'Top khoản chi lớn nhất'],
    };
  }

  private static handleSavingsAdvice(
    summary: MonthlyFinancialSummary,
    budgets: Budget[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    if (summary.totalIncome === 0) {
      return {
        intent: 'savings_advice',
        replyText:
          lang === 'vi'
            ? `Bạn chưa nhập thu nhập cho tháng ${month}. Vui lòng cập nhật thu nhập cố định và biến đổi để AI đưa ra kế hoạch tiết kiệm chuẩn quy tắc 50/30/20!`
            : `Please set your income for ${month} first so AI can calculate savings based on the 50/30/20 rule!`,
        evidenceText: `Thu nhập hiện tại: 0 đ.`,
        suggestions: ['Cập nhật thu nhập', 'Xem chi tiêu tháng này'],
      };
    }

    const savingsRatePct = (summary.savingsRate * 100).toFixed(0);
    const sorted: [string, number][] = Object.entries(summary.categoryExpenses).sort(
      (a, b) => Number(b[1]) - Number(a[1])
    );
    const topCatName = sorted.length > 0
      ? DEFAULT_CATEGORIES.find((c) => c.id === sorted[0][0])?.name || 'Chi tiêu chính'
      : 'Chi tiêu';
    const topCatAmount = sorted.length > 0 ? Number(sorted[0][1]) : 0;

    let advice = '';
    if (summary.savingsRate >= 0.2) {
      advice =
        lang === 'vi'
          ? `💡 Tỷ lệ tiết kiệm hiện tại là ${savingsRatePct}% (Dòng tiền còn lại: ${formatVND(summary.estimatedCashFlow)}). Bạn đang làm rất tốt!\n• Lời khuyên: Giữ vững đà này và cân nhắc trích 10% dòng tiền vào quỹ khẩn cấp hoặc đầu tư dài hạn.`
          : `💡 Current savings rate is ${savingsRatePct}% (${formatVND(summary.estimatedCashFlow)} cash flow). Excellent work! Keep it up!`;
    } else if (summary.savingsRate > 0) {
      advice =
        lang === 'vi'
          ? `💡 Tỷ lệ tiết kiệm hiện tại là ${savingsRatePct}% (còn dư ${formatVND(summary.estimatedCashFlow)}). Mức lý tưởng theo chuẩn 50/30/20 là tối thiểu 20%.\n• Gợi ý: Danh mục "${topCatName}" đang chiếm tỷ trọng lớn nhất (${formatVND(topCatAmount)}). Cắt giảm 10% mục này sẽ giúp bạn tiết kiệm thêm ${formatVND(Math.round(topCatAmount * 0.1))}/tháng.`
          : `💡 Savings rate is ${savingsRatePct}%. Aim for 20% by cutting 10% in "${topCatName}" to save an extra ${formatVND(Math.round(topCatAmount * 0.1))}.`;
    } else {
      advice =
        lang === 'vi'
          ? `🚨 Cảnh báo dòng tiền âm: Chi tiêu (${formatVND(summary.totalExpense)}) đang vượt thu nhập (${formatVND(summary.totalIncome)}) một khoản ${formatVND(Math.abs(summary.estimatedCashFlow))}!\n• Hành động khẩn cấp: Tạm hoãn các khoản mua sắm không thiết yếu và kiểm tra lại danh mục "${topCatName}".`
          : `🚨 Deficit warning: Expenses exceed income by ${formatVND(Math.abs(summary.estimatedCashFlow))}. Pause non-essential purchases immediately!`;
    }

    return {
      intent: 'savings_advice',
      replyText: advice,
      evidenceText: `Phân tích theo quy tắc tài chính 50/30/20 trên dòng tiền tháng ${month}.`,
      suggestions: ['Đánh giá điểm sức khỏe tài chính', 'Kiểm tra ngân sách', 'So sánh với tháng trước'],
    };
  }

  private static handleDailyAverage(
    summary: MonthlyFinancialSummary,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const daysInMonth = 30; // standard approximation
    const dailyAvg = summary.totalExpense > 0 ? Math.round(summary.totalExpense / daysInMonth) : 0;

    const reply =
      lang === 'vi'
        ? `📊 Bình quân mỗi ngày trong tháng ${month}, bạn tiêu khoảng ${formatVND(dailyAvg)}.\nTổng chi tiêu lũy kế đến nay là ${formatVND(summary.totalExpense)} qua ${summary.transactionCount} giao dịch.`
        : `📊 Your daily average spending in ${month} is around ${formatVND(dailyAvg)} per day (Total: ${formatVND(summary.totalExpense)} across ${summary.transactionCount} transactions).`;

    return {
      intent: 'daily_average',
      replyText: reply,
      evidenceText: `Ước tính dựa trên chu kỳ ${daysInMonth} ngày của tháng ${month}.`,
      suggestions: ['Top 3 khoản chi lớn nhất', 'Tôi có bị lố ngân sách không?', 'Lời khuyên tiết kiệm'],
    };
  }

  private static handleTopExpenses(
    transactions: Transaction[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const expenses = transactions
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount);

    if (expenses.length === 0) {
      return {
        intent: 'top_expenses',
        replyText:
          lang === 'vi'
            ? `Tháng ${month} chưa có khoản chi tiêu nào.`
            : `No expense transactions in ${month} yet.`,
        evidenceText: `Kỳ báo cáo: ${month}.`,
        suggestions: ['Ghi nhận giao dịch', 'Tổng quan thu chi'],
      };
    }

    const topList = expenses
      .slice(0, 3)
      .map((t, idx) => {
        const catName = DEFAULT_CATEGORIES.find((c) => c.id === t.categoryId)?.name || 'Khác';
        return `${idx + 1}. ${t.merchantName || catName}: ${formatVND(t.amount)} (${t.transactionDate})`;
      })
      .join('\n');

    const reply =
      lang === 'vi'
        ? `🏆 Top 3 giao dịch chi tiêu lớn nhất trong tháng ${month}:\n${topList}`
        : `🏆 Top 3 largest expenses in ${month}:\n${topList}`;

    return {
      intent: 'top_expenses',
      replyText: reply,
      evidenceText: `Dữ liệu từ ${expenses.length} khoản chi trong tháng ${month}.`,
      suggestions: ['Chi tiết danh mục ăn uống', 'Làm sao để tiết kiệm thêm?', 'Điểm sức khỏe tài chính'],
    };
  }

  private static handleMomComparison(
    mom: MonthOverMonthComparison,
    currentMonth: string,
    prevMonth: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    if (mom.previousPeriodExpense === 0) {
      return {
        intent: 'mom_comparison',
        replyText:
          lang === 'vi'
            ? `Chưa có đủ dữ liệu giao dịch của tháng ${prevMonth} để so sánh cùng kỳ với tháng ${currentMonth}.`
            : `Not enough data from ${prevMonth} to compare with ${currentMonth}.`,
        evidenceText: `Kỳ so sánh: ${currentMonth} vs ${prevMonth}.`,
        suggestions: ['Tổng quan tháng này', 'Kiểm tra ngân sách'],
      };
    }

    const isHigher = mom.diffAmount >= 0;
    const pct = (Math.abs(mom.percentageChange) * 100).toFixed(0);

    const reply =
      lang === 'vi'
        ? `📈 So sánh cùng kỳ ${mom.daysCompared} ngày đầu giữa ${currentMonth} và ${prevMonth}:\n• Tháng ${currentMonth}: ${formatVND(mom.currentPeriodExpense)}\n• Tháng ${prevMonth}: ${formatVND(mom.previousPeriodExpense)}\n• Biến động: ${isHigher ? '+' : '-'}${formatVND(Math.abs(mom.diffAmount))} (${isHigher ? 'Tăng' : 'Giảm'} ${pct}%).\n${isHigher ? '⚠️ Chi tiêu đang tăng nhanh hơn tháng trước, bạn nên chú ý cân đối.' : '🎉 Rất tốt! Bạn đang tiết kiệm hiệu quả hơn cùng kỳ tháng trước!'}`
        : `📈 MoM Comparison (${mom.daysCompared} days):\n• ${currentMonth}: ${formatVND(mom.currentPeriodExpense)}\n• ${prevMonth}: ${formatVND(mom.previousPeriodExpense)}\n• Change: ${isHigher ? '+' : '-'}${formatVND(Math.abs(mom.diffAmount))} (${pct}% ${isHigher ? 'increase' : 'decrease'}).`;

    return {
      intent: 'mom_comparison',
      replyText: reply,
      evidenceText: `So sánh cùng kỳ chuẩn ${mom.daysCompared} ngày (Deterministic Period Comparison).`,
      suggestions: ['Lời khuyên tiết kiệm', 'Top chi tiêu lớn nhất', 'Kiểm tra ngân sách'],
    };
  }

  private static handleHealthScore(
    summary: MonthlyFinancialSummary,
    budgets: Budget[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    // Deterministic Financial Health Score (0 - 100)
    let score = 50; // base score

    // Factor 1: Savings rate (+30 if >= 20%, +15 if > 0%, -30 if negative)
    if (summary.savingsRate >= 0.2) score += 30;
    else if (summary.savingsRate > 0) score += 15;
    else if (summary.totalExpense > summary.totalIncome && summary.totalIncome > 0) score -= 25;

    // Factor 2: Budget discipline (+20 if all budgets met, -15 if any exceeded)
    if (budgets.length > 0) {
      const anyOver = budgets.some((b) => (summary.categoryExpenses[b.categoryId] || 0) > b.limitAmount);
      if (anyOver) score -= 15;
      else score += 20;
    }

    score = Math.max(10, Math.min(100, score));

    let grade = 'Khá';
    if (score >= 85) grade = 'Xuất sắc';
    else if (score >= 70) grade = 'Tốt';
    else if (score >= 50) grade = 'Trung bình';
    else grade = 'Cần cải thiện';

    const reply =
      lang === 'vi'
        ? `⭐ Điểm sức khỏe tài chính tháng ${month}: ${score}/100 (${grade})\n• Tỷ lệ tiết kiệm: ${(summary.savingsRate * 100).toFixed(0)}%\n• Dòng tiền ước tính: ${formatVND(summary.estimatedCashFlow)}\n• Kỷ luật ngân sách: ${budgets.length > 0 ? 'Đã kiểm tra' : 'Chưa đặt ngân sách'}`
        : `⭐ Financial Health Score for ${month}: ${score}/100 (${grade})\n• Savings Rate: ${(summary.savingsRate * 100).toFixed(0)}%\n• Estimated Cash Flow: ${formatVND(summary.estimatedCashFlow)}`;

    return {
      intent: 'health_score',
      score,
      replyText: reply,
      evidenceText: `Đánh giá khách quan dựa trên thu nhập, chi tiêu và ngân sách tháng ${month}.`,
      suggestions: ['Làm sao nâng điểm sức khỏe?', 'Chi tiết các danh mục', 'Kiểm tra ngân sách'],
    };
  }

  private static handleOverallSummary(
    summary: MonthlyFinancialSummary,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const reply =
      lang === 'vi'
        ? `📋 Tổng quan tài chính tháng ${month}:\n• Tổng thu nhập: ${formatVND(summary.totalIncome)}\n• Tổng chi tiêu: ${formatVND(summary.totalExpense)}\n• Dòng tiền ước tính còn lại: ${formatVND(summary.estimatedCashFlow)} (${(summary.savingsRate * 100).toFixed(0)}% thu nhập)\n• Số giao dịch ghi nhận: ${summary.transactionCount}`
        : `📋 Financial Summary for ${month}:\n• Total Income: ${formatVND(summary.totalIncome)}\n• Total Expense: ${formatVND(summary.totalExpense)}\n• Estimated Cash Flow: ${formatVND(summary.estimatedCashFlow)} (${(summary.savingsRate * 100).toFixed(0)}%)\n• Transactions: ${summary.transactionCount}`;

    return {
      intent: 'overall_summary',
      replyText: reply,
      evidenceText: `Kỳ báo cáo: ${month} (Xác thực từ hệ số thu chi on-device).`,
      suggestions: [
        'Tháng này tôi tiêu nhiều nhất vào đâu?',
        'Tôi có bị lố ngân sách không?',
        'Tôi có thể tiết kiệm thêm bao nhiêu?',
        'Điểm sức khỏe tài chính của tôi?',
      ],
    };
  }
}
