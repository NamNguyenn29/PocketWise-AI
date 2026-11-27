import { Transaction } from '../../domain/entities/transaction';
import { MonthlyIncome } from '../../domain/entities/income';
import { Budget } from '../../domain/entities/budget';
import {
  computeMonthlySummary,
  computeCashFlowForecast,
  analyzeSpendingPatterns,
  MonthlyFinancialSummary,
  CashFlowForecast,
  SpendingPatternAnalysis,
} from '../../domain/services/financialMath.service';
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
  | 'cashflow_forecast'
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
    const forecast = computeCashFlowForecast(selectedMonth, summary);
    const patterns = analyzeSpendingPatterns(selectedMonth, summary, transactions);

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

    const intent = this.detectIntent(qLower);

    switch (intent) {
      case 'category_spend':
        return this.handleCategorySpend(qLower, summary, monthTransactions, selectedMonth, language);

      case 'budget_status':
        return this.handleBudgetStatus(budgets, summary, forecast, selectedMonth, language);

      case 'savings_advice':
        return this.handleSavingsAdvice(summary, forecast, patterns, budgets, selectedMonth, language);

      case 'daily_average':
        return this.handleDailyAverage(summary, forecast, selectedMonth, language);

      case 'cashflow_forecast':
        return this.handleCashFlowForecast(summary, forecast, patterns, selectedMonth, language);

      case 'top_expenses':
        return this.handleTopExpenses(monthTransactions, patterns, selectedMonth, language);

      case 'mom_comparison':
        return this.handleMomComparison(mom, selectedMonth, prevMonthString, language);

      case 'health_score':
        return this.handleHealthScore(summary, forecast, patterns, budgets, selectedMonth, language);

      case 'overall_summary':
      case 'unknown':
      default:
        return this.handleOverallSummary(summary, forecast, selectedMonth, language);
    }
  }

  private static detectIntent(q: string): AiIntent {
    if (
      q.includes('dự báo') ||
      q.includes('cuối tháng') ||
      q.includes('đốt tiền') ||
      q.includes('burn rate') ||
      q.includes('runway') ||
      q.includes('an toàn mỗi ngày') ||
      q.includes('forecast')
    ) {
      return 'cashflow_forecast';
    }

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
      q.includes('đột biến') ||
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
    const targetCat = DEFAULT_CATEGORIES.find(
      (c) => q.includes(c.name.toLowerCase()) || q.includes(c.id.replace('cat_', ''))
    );

    if (targetCat) {
      const spent = summary.categoryExpenses[targetCat.id] || 0;
      const count = transactions.filter((t) => t.categoryId === targetCat.id).length;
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
          'Dự báo dòng tiền cuối tháng',
          'Tôi có bị lố ngân sách không?',
        ],
      };
    }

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
      .slice(0, 4)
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
        'Dự báo dòng tiền cuối tháng',
        'Cách tối ưu chi tiêu ăn uống',
        'Tôi có thể tiết kiệm bao nhiêu?',
      ],
    };
  }

  private static handleBudgetStatus(
    budgets: Budget[],
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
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
        suggestions: ['Thiết lập ngân sách mới', 'Dự báo dòng tiền cuối tháng'],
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
          ? `⚠️ Cảnh báo: Bạn đang vượt ngân sách ở ${overBudgets.length} danh mục trong tháng ${month}:\n${overBudgets.join('\n')}\n• Hạn mức an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày.`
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
      suggestions: ['Lời khuyên tiết kiệm', 'Dự báo dòng tiền cuối tháng', 'Top khoản chi lớn nhất'],
    };
  }

  private static handleSavingsAdvice(
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
    patterns: SpendingPatternAnalysis,
    budgets: Budget[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    if (summary.totalIncome === 0) {
      return {
        intent: 'savings_advice',
        replyText:
          lang === 'vi'
            ? `Bạn chưa nhập thu nhập cho tháng ${month}. Vui lòng cập nhật thu nhập để AI lập kế hoạch tiết kiệm chuẩn quy tắc 50/30/20 và tính hạn mức chi an toàn mỗi ngày!`
            : `Please set your income for ${month} first so AI can calculate savings based on the 50/30/20 rule!`,
        evidenceText: `Phân tích theo quy tắc tài chính 50/30/20 (${month}).`,
        suggestions: ['Cập nhật thu nhập', 'Xem chi tiêu tháng này'],
      };
    }

    const savingsRatePct = (summary.savingsRate * 100).toFixed(0);
    const needsPct = Math.round(patterns.needsRatioOfIncome * 100);
    const wantsPct = Math.round(patterns.wantsRatioOfIncome * 100);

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
          ? `💡 Tỷ lệ tiết kiệm hiện tại đạt ${savingsRatePct}% (Dòng tiền còn lại: ${formatVND(summary.estimatedCashFlow)}).\n` +
            `• Phân bổ 50/30/20 thực tế: Thiết yếu ${needsPct}% (${formatVND(patterns.needsExpense)}) | Mong muốn ${wantsPct}% (${formatVND(patterns.wantsExpense)}).\n` +
            `• Định mức chi an toàn trong ${forecast.remainingDays} ngày còn lại: tối đa ${formatVND(forecast.safeToSpendPerDay)}/ngày.\n` +
            `• Chiến lược tối ưu: Nếu cắt giảm 10% tại mục "${topCatName}" (${formatVND(topCatAmount)}), bạn sẽ tích lũy thêm được ${formatVND(Math.round(topCatAmount * 0.1))} vào quỹ dự phòng.`
          : `💡 Current savings rate is ${savingsRatePct}% (${formatVND(summary.estimatedCashFlow)} cash flow). Safe daily allowance: ${formatVND(forecast.safeToSpendPerDay)}/day.`;
    } else if (summary.savingsRate > 0) {
      advice =
        lang === 'vi'
          ? `💡 Tỷ lệ tiết kiệm hiện tại là ${savingsRatePct}% (còn dư ${formatVND(summary.estimatedCashFlow)}), thấp hơn ngưỡng khuyến nghị 20%.\n` +
            `• Cơ cấu 50/30/20: Thiết yếu ${needsPct}% | Mong muốn ${wantsPct}%.\n` +
            `• Hạn mức an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày.\n` +
            `• Gợi ý hành động: Danh mục "${topCatName}" đang chiếm nhiều nhất (${formatVND(topCatAmount)}). Giảm 15% mục này sẽ giúp bạn tiết kiệm thêm ${formatVND(Math.round(topCatAmount * 0.15))}/tháng.`
          : `💡 Savings rate is ${savingsRatePct}%. Aim for 20% by cutting 15% in "${topCatName}" to save an extra ${formatVND(Math.round(topCatAmount * 0.15))}.`;
    } else {
      advice =
        lang === 'vi'
          ? `🚨 Cảnh báo thâm hụt dòng tiền: Chi tiêu (${formatVND(summary.totalExpense)}) đã vượt thu nhập (${formatVND(summary.totalIncome)}) một khoản ${formatVND(Math.abs(summary.estimatedCashFlow))}!\n` +
            `• Tốc độ đốt tiền hiện tại: ${formatVND(forecast.dailyBurnRate)}/ngày.\n` +
            `• Hành động khẩn cấp: Tạm dừng toàn bộ nhóm Mong muốn (${formatVND(patterns.wantsExpense)}) và cắt giảm tối đa danh mục "${topCatName}".`
          : `🚨 Deficit warning: Expenses exceed income by ${formatVND(Math.abs(summary.estimatedCashFlow))}. Pause non-essential purchases immediately!`;
    }

    return {
      intent: 'savings_advice',
      replyText: advice,
      evidenceText: `Phân tích theo quy tắc tài chính 50/30/20 và tốc độ dòng tiền tháng ${month}.`,
      suggestions: ['Dự báo dòng tiền cuối tháng', 'Đánh giá điểm sức khỏe tài chính', 'Kiểm tra ngân sách'],
    };
  }

  private static handleDailyAverage(
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const reply =
      lang === 'vi'
        ? `📊 Bình quân mỗi ngày (${forecast.elapsedDays} ngày đã qua của tháng ${month}), bạn tiêu ${formatVND(forecast.dailyBurnRate)}/ngày.\n` +
          `• Dự báo tổng chi cuối tháng (${forecast.daysInMonth} ngày): ${formatVND(forecast.projectedMonthEndExpense)}\n` +
          `• Định mức chi an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày`
        : `📊 Your daily average spending in ${month} is ${formatVND(forecast.dailyBurnRate)} per day (Projected month-end: ${formatVND(forecast.projectedMonthEndExpense)}).`;

    return {
      intent: 'daily_average',
      replyText: reply,
      evidenceText: `Tính trên ${forecast.elapsedDays}/${forecast.daysInMonth} ngày thực tế của tháng ${month}.`,
      suggestions: ['Dự báo dòng tiền cuối tháng', 'Top 3 khoản chi lớn nhất', 'Lời khuyên tiết kiệm'],
    };
  }

  private static handleCashFlowForecast(
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
    patterns: SpendingPatternAnalysis,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const reply =
      lang === 'vi'
        ? `🔮 Dự báo Dòng tiền Cuối tháng ${month} (${forecast.elapsedDays}/${forecast.daysInMonth} ngày):\n` +
          `• Tốc độ đốt tiền (Burn Rate): ${formatVND(forecast.dailyBurnRate)}/ngày\n` +
          `• Dự báo tổng chi cả tháng: ${formatVND(forecast.projectedMonthEndExpense)}\n` +
          `• Dự báo dòng tiền cuối tháng: ${formatVND(forecast.projectedMonthEndCashFlow)}\n` +
          `• Hạn mức an toàn mỗi ngày còn lại (${forecast.remainingDays} ngày): ${formatVND(forecast.safeToSpendPerDay)}/ngày` +
          (forecast.runwayDays !== null ? `\n• Sức bền dòng tiền (Runway): còn đủ chi tiêu khoảng ${forecast.runwayDays} ngày với tốc độ hiện tại.` : '')
        : `🔮 Cash-Flow Forecast for ${month}:\n• Daily Burn Rate: ${formatVND(forecast.dailyBurnRate)}/day\n• Projected Month-End Spend: ${formatVND(forecast.projectedMonthEndExpense)}\n• Safe Daily Allowance: ${formatVND(forecast.safeToSpendPerDay)}/day`;

    return {
      intent: 'cashflow_forecast',
      replyText: reply,
      evidenceText: `Mô hình dự báo tuyến tính từ ${summary.transactionCount} giao dịch thực tế (${month}).`,
      suggestions: ['Lời khuyên tiết kiệm 50/30/20', 'Điểm sức khỏe tài chính', 'Top khoản chi lớn nhất'],
    };
  }

  private static handleTopExpenses(
    transactions: Transaction[],
    patterns: SpendingPatternAnalysis,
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

    const anomalyNote =
      patterns.anomalies.length > 0 && lang === 'vi'
        ? `\n⚠️ Phát hiện đột biến: "${patterns.anomalies[0].merchantName}" cao gấp ${patterns.anomalies[0].ratioToAverage}x mức trung bình giao dịch tháng.`
        : '';

    const reply =
      lang === 'vi'
        ? `🏆 Top 3 giao dịch chi tiêu lớn nhất trong tháng ${month}:\n${topList}${anomalyNote}`
        : `🏆 Top 3 largest expenses in ${month}:\n${topList}`;

    return {
      intent: 'top_expenses',
      replyText: reply,
      evidenceText: `Dữ liệu từ ${expenses.length} khoản chi trong tháng ${month}.`,
      suggestions: ['Dự báo dòng tiền cuối tháng', 'Làm sao để tiết kiệm thêm?', 'Điểm sức khỏe tài chính'],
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
        suggestions: ['Dự báo dòng tiền cuối tháng', 'Kiểm tra ngân sách'],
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
      suggestions: ['Lời khuyên tiết kiệm', 'Dự báo dòng tiền cuối tháng', 'Kiểm tra ngân sách'],
    };
  }

  private static handleHealthScore(
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
    patterns: SpendingPatternAnalysis,
    budgets: Budget[],
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    let score = 50;

    // Factor 1: Savings rate (+30 if >= 20%, +15 if > 0%, -25 if negative)
    if (summary.savingsRate >= 0.2) score += 30;
    else if (summary.savingsRate > 0) score += 15;
    else if (summary.totalExpense > summary.totalIncome && summary.totalIncome > 0) score -= 25;

    // Factor 2: Budget discipline (+15 if all budgets met, -15 if any exceeded)
    if (budgets.length > 0) {
      const anyOver = budgets.some((b) => (summary.categoryExpenses[b.categoryId] || 0) > b.limitAmount);
      if (anyOver) score -= 15;
      else score += 15;
    }

    // Factor 3: End-of-month forecast trajectory (+5 if projected surplus, -10 if projected deficit)
    if (summary.totalIncome > 0) {
      if (forecast.projectedMonthEndCashFlow >= 0) score += 5;
      else score -= 10;
    }

    score = Math.max(10, Math.min(100, score));

    let grade = 'Khá';
    if (score >= 85) grade = 'Xuất sắc';
    else if (score >= 70) grade = 'Tốt';
    else if (score >= 50) grade = 'Trung bình';
    else grade = 'Cần cải thiện';

    const reply =
      lang === 'vi'
        ? `⭐ Điểm sức khỏe tài chính tháng ${month}: ${score}/100 (${grade})\n` +
          `• Tỷ lệ tiết kiệm: ${(summary.savingsRate * 100).toFixed(0)}% (Dòng tiền dư: ${formatVND(summary.estimatedCashFlow)})\n` +
          `• Tốc độ tiêu: ${formatVND(forecast.dailyBurnRate)}/ngày | Dự báo cuối tháng: ${formatVND(forecast.projectedMonthEndExpense)}\n` +
          `• Định mức an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày`
        : `⭐ Financial Health Score for ${month}: ${score}/100 (${grade})\n• Savings Rate: ${(summary.savingsRate * 100).toFixed(0)}%\n• Safe Daily Allowance: ${formatVND(forecast.safeToSpendPerDay)}/day`;

    return {
      intent: 'health_score',
      score,
      replyText: reply,
      evidenceText: `Đánh giá đa chiều dựa trên dòng tiền, tốc độ đốt tiền và kỷ luật ngân sách tháng ${month}.`,
      suggestions: ['Dự báo dòng tiền cuối tháng', 'Làm sao nâng điểm sức khỏe?', 'Kiểm tra ngân sách'],
    };
  }

  private static handleOverallSummary(
    summary: MonthlyFinancialSummary,
    forecast: CashFlowForecast,
    month: string,
    lang: 'vi' | 'en'
  ): AiResponse {
    const reply =
      lang === 'vi'
        ? `📋 Tổng quan & Dự báo dòng tiền tháng ${month}:\n` +
          `• Tổng thu nhập: ${formatVND(summary.totalIncome)}\n` +
          `• Tổng chi tiêu: ${formatVND(summary.totalExpense)} (${summary.transactionCount} giao dịch)\n` +
          `• Dòng tiền còn lại: ${formatVND(summary.estimatedCashFlow)} (${(summary.savingsRate * 100).toFixed(0)}% thu nhập)\n` +
          `• Tốc độ chi: ${formatVND(forecast.dailyBurnRate)}/ngày | Dự báo cuối tháng: ${formatVND(forecast.projectedMonthEndExpense)}\n` +
          `• Hạn mức an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày`
        : `📋 Financial Summary for ${month}:\n• Total Income: ${formatVND(summary.totalIncome)}\n• Total Expense: ${formatVND(summary.totalExpense)}\n• Estimated Cash Flow: ${formatVND(summary.estimatedCashFlow)}\n• Safe Daily Spend: ${formatVND(forecast.safeToSpendPerDay)}/day`;

    return {
      intent: 'overall_summary',
      replyText: reply,
      evidenceText: `Kỳ báo cáo: ${month} (Xác thực từ hệ số thu chi on-device).`,
      suggestions: [
        'Dự báo dòng tiền cuối tháng',
        'Tháng này tôi tiêu nhiều nhất vào đâu?',
        'Tôi có bị lố ngân sách không?',
        'Điểm sức khỏe tài chính của tôi?',
      ],
    };
  }
}
