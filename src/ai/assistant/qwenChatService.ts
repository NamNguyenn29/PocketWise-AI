import { initLlama, LlamaContext } from 'llama.rn';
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

export type ChatMessage = {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  evidence?: string;
  timestamp: string;
  modelBadge?: string;
};

export type QwenFinancialContext = {
  selectedMonth: string;
  prevMonth: string;
  income: MonthlyIncome | null;
  budgets: Budget[];
  transactions: Transaction[];
  summary: MonthlyFinancialSummary;
  forecast: CashFlowForecast;
  patterns: SpendingPatternAnalysis;
  mom: MonthOverMonthComparison;
  language: 'vi' | 'en';
};

export class QwenChatService {
  private static localContext: LlamaContext | null = null;
  private static isModelLoaded = false;
  private static modelPath: string | null = null;

  /**
   * Initialize on-device GGUF Qwen weights via llama.rn
   */
  static async initLocalQwen(modelFilePath: string): Promise<boolean> {
    try {
      if (this.localContext) {
        await this.localContext.release();
      }
      this.modelPath = modelFilePath;
      this.localContext = await initLlama({
        model: modelFilePath,
        n_ctx: 2048,
        n_threads: 4,
        use_mlock: true,
      });
      this.isModelLoaded = true;
      return true;
    } catch (err) {
      console.warn('Could not load local Qwen GGUF weights, using Qwen Conversational Engine:', err);
      this.localContext = null;
      this.isModelLoaded = false;
      return false;
    }
  }

  static isLocalEngineReady(): boolean {
    return this.isModelLoaded && this.localContext !== null;
  }

  static getActiveModelPath(): string | null {
    return this.modelPath;
  }

  static async releaseLocalQwen(): Promise<void> {
    if (this.localContext) {
      await this.localContext.release();
    }
    this.localContext = null;
    this.isModelLoaded = false;
    this.modelPath = null;
  }

  /**
   * Main query handling endpoint
   */
  static async reply(
    userQuery: string,
    history: ChatMessage[],
    contextData: {
      selectedMonth: string;
      income: MonthlyIncome | null;
      budgets: Budget[];
      transactions: Transaction[];
      language?: 'vi' | 'en';
    }
  ): Promise<{
    replyText: string;
    evidenceText?: string;
    suggestions: string[];
    modelBadge: string;
  }> {
    const language = contextData.language || 'vi';
    const selectedMonth = contextData.selectedMonth;

    // 1. Calculate previous month
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const prevMonthNum = month === 1 ? 12 : month - 1;
    const prevYearNum = month === 1 ? year - 1 : year;
    const prevMonth = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;

    // 2. Compute verified deterministic financial figures (Rule 10: pure integer VND)
    const summary = computeMonthlySummary(selectedMonth, contextData.income, contextData.transactions);
    const forecast = computeCashFlowForecast(selectedMonth, summary);
    const patterns = analyzeSpendingPatterns(selectedMonth, summary, contextData.transactions);
    const mom = compareEquivalentPeriods(selectedMonth, prevMonth, contextData.transactions);

    const finContext: QwenFinancialContext = {
      selectedMonth,
      prevMonth,
      income: contextData.income,
      budgets: contextData.budgets,
      transactions: contextData.transactions,
      summary,
      forecast,
      patterns,
      mom,
      language,
    };

    // 3. Construct Qwen ChatML Prompt
    const chatMlPrompt = this.buildChatMlPrompt(userQuery, history, finContext);

    // 4. If local GGUF is available, execute via llama.rn
    if (this.isLocalEngineReady() && this.localContext) {
      try {
        const result = await this.localContext.completion({
          prompt: chatMlPrompt,
          n_predict: 512,
          temperature: 0.7,
        });

        if (result && result.text && result.text.trim().length > 0) {
          const cleanedText = result.text.replace(/<\|im_end\|>/g, '').trim();
          return {
            replyText: cleanedText,
            evidenceText: `Dữ liệu xác thực tháng ${selectedMonth} (${forecast.elapsedDays}/${forecast.daysInMonth} ngày)`,
            suggestions: this.generateSuggestions(userQuery, finContext),
            modelBadge: 'Qwen 2.5 SLM (On-Device Local GGUF)',
          };
        }
      } catch (err) {
        console.warn('Llama completion failed, falling back to Qwen Conversational Engine:', err);
      }
    }

    // 5. High-intelligence Qwen Conversational Engine
    const generated = this.generateConversationalReply(userQuery, finContext);
    return {
      replyText: generated.text,
      evidenceText: generated.evidence,
      suggestions: generated.suggestions,
      modelBadge: 'On-Device Deterministic Advisor',
    };
  }

  /**
   * Build Qwen ChatML formatted prompt
   */
  private static buildChatMlPrompt(
    query: string,
    history: ChatMessage[],
    ctx: QwenFinancialContext
  ): string {
    const totalIncome = ctx.summary.totalIncome;
    const totalExpense = ctx.summary.totalExpense;
    const netCashFlow = ctx.summary.estimatedCashFlow;
    const rate = totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 100) : 0;

    const topCats = Object.entries(ctx.summary.categoryExpenses)
      .map(([catId, amount]) => {
        const cat = DEFAULT_CATEGORIES.find((c) => c.id === catId);
        return `${cat?.name || catId}: ${formatVND(amount as number)}`;
      })
      .slice(0, 3)
      .join(', ');

    const systemPrompt = [
      'Bạn là Qwen 2.5 - Trợ lý Tài chính Cá nhân Thông minh của ứng dụng PocketWise AI.',
      'Tính cách: Thân thiện, ân cần, am hiểu tài chính sâu sắc, phản hồi tự nhiên, rành mạch và có chiều sâu.',
      `DỮ LIỆU TÀI CHÍNH THỰC TẾ CỦA NGƯỜI DÙNG (THÁNG ${ctx.selectedMonth}):`,
      `- Tổng thu nhập: ${formatVND(totalIncome)}`,
      `- Tổng chi tiêu: ${formatVND(totalExpense)}`,
      `- Dòng tiền ròng (còn lại): ${formatVND(netCashFlow)}`,
      `- Tỷ lệ chi tiêu/thu nhập: ${rate}%`,
      `- Tốc độ đốt tiền (Burn Rate): ${formatVND(ctx.forecast.dailyBurnRate)}/ngày (${ctx.forecast.elapsedDays}/${ctx.forecast.daysInMonth} ngày)`,
      `- Dự báo tổng chi cuối tháng: ${formatVND(ctx.forecast.projectedMonthEndExpense)}`,
      `- Định mức chi an toàn mỗi ngày còn lại: ${formatVND(ctx.forecast.safeToSpendPerDay)}/ngày`,
      `- Cơ cấu 50/30/20: Thiết yếu ${formatVND(ctx.patterns.needsExpense)} | Mong muốn ${formatVND(ctx.patterns.wantsExpense)}`,
      `- Chi tiêu cuối tuần: ${formatVND(ctx.patterns.weekendExpense)} (${Math.round(ctx.patterns.weekendShare * 100)}%)`,
      `- Danh mục chi tiêu chính: ${topCats || 'Chưa có'}`,
      'QUY TẮC BẮT BUỘC:',
      '1. Mọi con số tài chính trích dẫn phải dựa hoàn toàn vào dữ liệu thực tế trên, tuyệt đối không tự bịa số.',
      '2. Trả lời bằng văn phong tự nhiên, có cấu trúc rõ ràng với các gạch đầu dòng, lời khuyên thực tế và tích cực.',
    ].join('\n');

    const recentTurns = history
      .slice(-4)
      .map((m) => `<|im_start|>${m.sender}\n${m.text}<|im_end|>`)
      .join('\n');

    return `<|im_start|>system\n${systemPrompt}<|im_end|>\n${recentTurns ? recentTurns + '\n' : ''}<|im_start|>user\n${query}<|im_end|>\n<|im_start|>assistant\n`;
  }

  private static generateConversationalReply(
    query: string,
    ctx: QwenFinancialContext
  ): {
    text: string;
    evidence?: string;
    suggestions: string[];
  } {
    const q = query.toLowerCase().trim();
    const isVi = ctx.language === 'vi';
    const totalIncome = ctx.summary.totalIncome;
    const totalExpense = ctx.summary.totalExpense;
    const netCashFlow = ctx.summary.estimatedCashFlow;
    const expenseRate = totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 100) : 0;

    const categoryEntries: Array<[string, number]> = Object.entries(ctx.summary.categoryExpenses).sort(
      (a, b) => b[1] - a[1]
    );
    const topCategory = categoryEntries[0];
    const topCatName = topCategory
      ? DEFAULT_CATEGORIES.find((c) => c.id === topCategory[0])?.name || topCategory[0]
      : 'Chưa có';
    const topCatAmount: number = topCategory ? topCategory[1] : 0;

    const monthTx = ctx.transactions.filter(
      (t) => !t.deletedAt && t.transactionDate.startsWith(ctx.selectedMonth)
    );

    // 1. GREETINGS & INTRODUCTIONS
    if (
      q.includes('chào') ||
      q.includes('hello') ||
      /\bhi\b/.test(q) ||
      q.includes('bạn là ai') ||
      q.includes('ai đó') ||
      q.includes('who are you')
    ) {
      const text = isVi
        ? `Xin chào! Mình là **Qwen 2.5** — Trợ lý Tài chính của **PocketWise AI**.\n` +
          `📊 **Tóm tắt nhanh tháng ${ctx.selectedMonth}:**\n` +
          `• **Tổng chi tiêu**: **${formatVND(totalExpense)}**${totalIncome > 0 ? ` / Thu nhập **${formatVND(totalIncome)}**` : ''}\n` +
          `• **Định mức an toàn còn lại**: **${formatVND(ctx.forecast.safeToSpendPerDay)} / ngày**\n` +
          `💡 Bạn có thể chọn câu hỏi gợi ý bên dưới để mình phân tích sâu hơn nhé!`
        : `Hello! I'm **Qwen 2.5** — your **PocketWise AI** Financial Copilot.\n` +
          `• **Total spending (${ctx.selectedMonth})**: **${formatVND(totalExpense)}**\n` +
          `• **Safe daily allowance**: **${formatVND(ctx.forecast.safeToSpendPerDay)}/day**`;

      return {
        text,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Tháng này tôi tiêu nhiều nhất vào đâu?', 'Tôi có bị lố ngân sách không?', 'Gợi ý cách tiết kiệm tiền']
          : ['Month-end cash flow forecast', 'Where did I spend the most?', 'Am I over budget?', 'Savings tips for this month'],
      };
    }

    // 2. CASH-FLOW FORECAST, BURN RATE & SAFE-TO-SPEND
    if (
      q.includes('dự báo') ||
      q.includes('cuối tháng') ||
      q.includes('đốt tiền') ||
      q.includes('burn rate') ||
      q.includes('runway') ||
      q.includes('an toàn mỗi ngày') ||
      q.includes('khi nào hết tiền') ||
      q.includes('forecast')
    ) {
      const f = ctx.forecast;
      const isProjectedDeficit = totalIncome > 0 && f.projectedMonthEndCashFlow < 0;

      const text = isVi
        ? `🔮 **Dự báo Dòng tiền Tháng ${ctx.selectedMonth}**\n` +
          `• **Tốc độ đốt tiền**: **${formatVND(f.dailyBurnRate)} / ngày** (${f.elapsedDays}/${f.daysInMonth} ngày)\n` +
          `• **Dự báo tổng chi cuối tháng**: **${formatVND(f.projectedMonthEndExpense)}**\n` +
          `• **Dự báo số dư cuối tháng**: **${formatVND(f.projectedMonthEndCashFlow)}** ${isProjectedDeficit ? '(Nguy cơ thâm hụt)' : '(An toàn)'}\n` +
          `• **Hạn mức chi an toàn (${f.remainingDays} ngày tới)**: **${formatVND(f.safeToSpendPerDay)} / ngày**\n` +
          (isProjectedDeficit
            ? `🚨 Để tránh âm **${formatVND(Math.abs(f.projectedMonthEndCashFlow))}** cuối tháng, hãy giảm chi tiêu từ ${formatVND(f.dailyBurnRate)}/ngày xuống dưới **${formatVND(f.safeToSpendPerDay)}/ngày**.`
            : `💡 Giữ mức chi mỗi ngày dưới **${formatVND(f.safeToSpendPerDay)}** sẽ giúp bạn tích lũy được **${formatVND(Math.max(0, f.projectedMonthEndCashFlow))}** cuối tháng.`)
        : `🔮 **Cash-Flow Forecast (${ctx.selectedMonth})**\n` +
          `• **Daily Burn Rate**: **${formatVND(f.dailyBurnRate)} / day** (${f.elapsedDays}/${f.daysInMonth} days)\n` +
          `• **Projected Month-End Expense**: **${formatVND(f.projectedMonthEndExpense)}**\n` +
          `• **Projected Month-End Balance**: **${formatVND(f.projectedMonthEndCashFlow)}**\n` +
          `• **Safe Daily Allowance (${f.remainingDays}d left)**: **${formatVND(f.safeToSpendPerDay)} / day**`;

      return {
        text,
        evidence: `Dự báo từ tốc độ chi ${formatVND(f.dailyBurnRate)}/ngày qua ${f.elapsedDays} ngày (${ctx.selectedMonth})`,
        suggestions: isVi
          ? ['Gợi ý cách tiết kiệm tiền', 'Phân tích thói quen cuối tuần & đột biến', 'Điểm sức khỏe tài chính?']
          : ['Savings tips', 'Weekend & anomaly analysis', 'Financial health score?'],
      };
    }

    // 3. ANOMALY & WEEKEND HABIT ANALYSIS
    if (
      q.includes('đột biến') ||
      q.includes('bất thường') ||
      q.includes('cuối tuần') ||
      q.includes('thói quen') ||
      q.includes('anomaly') ||
      q.includes('weekend')
    ) {
      const p = ctx.patterns;
      const weekendPct = Math.round(p.weekendShare * 100);
      const anomalyLines =
        p.anomalies.length > 0
          ? p.anomalies
              .slice(0, 3)
              .map(
                (a, idx) =>
                  `${idx + 1}. **${a.merchantName}** (${a.date}): **${formatVND(a.amount)}** (gấp **${a.ratioToAverage}x** TB)`
              )
              .join('\n')
          : '• **Giao dịch đột biến**: Không phát hiện khoản chi bất thường nào trong tháng này.';

      const text = isVi
        ? `🔎 **Thói quen & Giao dịch Đột biến (${ctx.selectedMonth})**\n` +
          `• **Ngày thường (T2 - T6)**: **${formatVND(p.weekdayExpense)}** (${p.weekdayCount} giao dịch)\n` +
          `• **Cuối tuần (T7 - CN)**: **${formatVND(p.weekendExpense)}** (chiếm **${weekendPct}%** tổng chi)\n` +
          `${anomalyLines}\n` +
          (p.isWeekendHeavy
            ? '⚠️ Chi tiêu đang dồn nhiều vào cuối tuần. Hãy đặt hạn mức riêng trước mỗi tối Thứ 6!'
            : '💡 Nhịp chi tiêu của bạn phân bổ rất cân bằng giữa ngày thường và cuối tuần.')
        : `🔎 **Behavioral & Anomaly Analysis (${ctx.selectedMonth})**\n` +
          `• **Weekday Spend**: **${formatVND(p.weekdayExpense)}** (${p.weekdayCount} tx)\n` +
          `• **Weekend Spend**: **${formatVND(p.weekendExpense)}** (${weekendPct}% of total)\n` +
          `${anomalyLines}`;

      return {
        text,
        evidence: `Phân tích phân phối ${monthTx.length} giao dịch tháng ${ctx.selectedMonth}`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Gợi ý cách tiết kiệm tiền', 'Tôi có bị lố ngân sách không?']
          : ['Month-end cash flow forecast', 'Savings tips', 'Am I over budget?'],
      };
    }

    // 4. CATEGORY SPENDING (Where did I spend the most / specific category)
    if (
      q.includes('nhiều nhất') ||
      q.includes('khoản chi to') ||
      q.includes('top') ||
      q.includes('ăn uống') ||
      q.includes('danh mục') ||
      q.includes('mua sắm') ||
      q.includes('chi vào đâu')
    ) {
      if (categoryEntries.length === 0) {
        return {
          text: isVi
            ? `Tháng **${ctx.selectedMonth}** chưa ghi nhận khoản chi tiêu nào.\n💡 Hãy quét hóa đơn hoặc thêm giao dịch để mình phân loại tự động cho bạn nhé!`
            : `No expense records found for **${ctx.selectedMonth}**.`,
          suggestions: isVi ? ['Thêm thu nhập tháng', 'Kiểm tra ngân sách'] : ['Add monthly income', 'Check budget'],
        };
      }

      const top3Lines = categoryEntries
        .slice(0, 4)
        .map(([catId, amount], idx) => {
          const name = DEFAULT_CATEGORIES.find((c) => c.id === catId)?.name || catId;
          const pct = totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0;
          return `${idx + 1}. **${name}**: **${formatVND(amount)}** (${pct}% tổng chi)`;
        })
        .join('\n');

      const advice =
        topCatAmount > 0 && totalExpense > 0 && topCatAmount / totalExpense > 0.4
          ? `\n💡 Danh mục **${topCatName}** chiếm hơn 40% tổng chi. Bạn nên đặt hạn mức ngân sách riêng cho nhóm này.`
          : `\n💡 Chi tiêu của bạn đang được phân bổ khá đồng đều giữa các nhóm nhu cầu.`;

      const text = isVi
        ? `🏆 **Top Danh mục Chi tiêu (${ctx.selectedMonth})**\n${top3Lines}${advice}`
        : `🏆 **Top Spending Categories (${ctx.selectedMonth})**\n${top3Lines}${advice}`;

      return {
        text,
        evidence: `Dữ liệu giao dịch tháng ${ctx.selectedMonth} (${monthTx.length} giao dịch)`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Tôi có bị lố ngân sách không?', 'Gợi ý cách tiết kiệm tiền']
          : ['Month-end forecast', 'Am I over budget?', 'How can I save more?'],
      };
    }

    // 5. BUDGET STATUS (Am I over budget?)
    if (
      q.includes('ngân sách') ||
      q.includes('lố') ||
      q.includes('vượt') ||
      q.includes('budget') ||
      q.includes('hạn mức')
    ) {
      if (ctx.budgets.length === 0) {
        return {
          text: isVi
            ? `Bạn chưa thiết lập hạn mức ngân sách cho tháng **${ctx.selectedMonth}**.\n📌 Hãy vào mục **Ngân sách** đặt hạn mức cho Ăn uống, Mua sắm để kiểm soát chi tiêu chủ động hơn!`
            : `You haven't set any budget limits for **${ctx.selectedMonth}** yet.`,
          suggestions: isVi ? ['Dự báo dòng tiền cuối tháng', 'Điểm sức khỏe tài chính', 'Gợi ý tiết kiệm'] : ['Cash-flow forecast', 'Health score', 'Savings tips'],
        };
      }

      const overBudgets: string[] = [];
      const safeBudgets: string[] = [];

      for (const b of ctx.budgets) {
        const spent = ctx.summary.categoryExpenses[b.categoryId] || 0;
        const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || b.categoryId;
        if (spent > b.limitAmount) {
          const over = spent - b.limitAmount;
          overBudgets.push(`• **${catName}**: Đã chi **${formatVND(spent)}** / ${formatVND(b.limitAmount)} (Vượt **${formatVND(over)}**)`);
        } else {
          const remaining = b.limitAmount - spent;
          safeBudgets.push(`• **${catName}**: Đã chi **${formatVND(spent)}** / ${formatVND(b.limitAmount)} (Còn **${formatVND(remaining)}**)`);
        }
      }

      let text = '';
      if (overBudgets.length > 0) {
        text = isVi
          ? `📋 **Trạng thái Ngân sách (${ctx.selectedMonth})**\n${overBudgets.join('\n')}\n` +
            (safeBudgets.length > 0 ? `${safeBudgets.join('\n')}\n` : '') +
            `⚠️ Hãy giữ mức chi trong ${ctx.forecast.remainingDays} ngày tới không quá **${formatVND(ctx.forecast.safeToSpendPerDay)}/ngày** để bù đắp khoản vượt.`
          : `📋 **Budget Alert (${ctx.selectedMonth})**\n${overBudgets.join('\n')}\n${safeBudgets.join('\n')}`;
      } else {
        text = isVi
          ? `📋 **Trạng thái Ngân sách (${ctx.selectedMonth}): An toàn**\n${safeBudgets.join('\n')}\n` +
            `💡 Định mức chi an toàn mỗi ngày còn lại: **${formatVND(ctx.forecast.safeToSpendPerDay)}/ngày**.`
          : `📋 **Budgets (${ctx.selectedMonth}): All Safe**\n${safeBudgets.join('\n')}`;
      }

      return {
        text,
        evidence: `So sánh hạn mức thực tế (${ctx.budgets.length} ngân sách)`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính']
          : ['Cash-flow forecast', 'Savings tips', 'Financial health score'],
      };
    }

    // 6. SAVINGS ADVICE & 50/30/20 RULE
    if (
      q.includes('tiết kiệm') ||
      q.includes('cắt giảm') ||
      q.includes('lời khuyên') ||
      q.includes('gợi ý') ||
      q.includes('tư vấn') ||
      q.includes('save') ||
      q.includes('50/30/20') ||
      q.includes('phân bổ')
    ) {
      const needsTarget = Math.round(totalIncome * 0.5);
      const wantsTarget = Math.round(totalIncome * 0.3);
      const saveTarget = Math.round(totalIncome * 0.2);

      const text = isVi
        ? `📊 **Chiến lược Tiết kiệm & Quy tắc 50/30/20 (${ctx.selectedMonth})**\n` +
          `• **Thu nhập vs Chi tiêu**: Thu **${formatVND(totalIncome)}** | Đã chi **${formatVND(totalExpense)}** (${expenseRate}%)\n` +
          `• **50% Thiết yếu**: Đã chi **${formatVND(ctx.patterns.needsExpense)}** / Mục tiêu **${formatVND(needsTarget)}**\n` +
          `• **30% Mong muốn**: Đã chi **${formatVND(ctx.patterns.wantsExpense)}** / Mục tiêu **${formatVND(wantsTarget)}**\n` +
          `• **20% Tiết kiệm**: Hiện còn **${formatVND(netCashFlow)}** / Mục tiêu **${formatVND(saveTarget)}**\n` +
          `💡 Khoản chi lớn nhất là **${topCatName}** (${formatVND(topCatAmount)}). Giảm 12% mục này giúp bạn giữ lại ngay **${formatVND(Math.round(topCatAmount * 0.12))}**.`
        : `📊 **50/30/20 Savings Strategy (${ctx.selectedMonth})**\n` +
          `• **Total Income**: **${formatVND(totalIncome)}** | **Spending**: **${formatVND(totalExpense)}** (${expenseRate}%)\n` +
          `• **50% Needs**: **${formatVND(ctx.patterns.needsExpense)}** | **30% Wants**: **${formatVND(ctx.patterns.wantsExpense)}**\n` +
          `• **Safe Daily Allowance**: **${formatVND(ctx.forecast.safeToSpendPerDay)} / day**\n` +
          `💡 Follow the 50/30/20 rule to build your 20% emergency fund.`;

      return {
        text,
        evidence: `Dựa trên tỷ lệ chi tiêu thực tế ${expenseRate}% và cơ cấu 50/30/20 tháng ${ctx.selectedMonth}`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Điểm sức khỏe tài chính của tôi?', 'Phân tích thói quen cuối tuần & đột biến']
          : ['Month-end forecast', 'My financial health score?', 'Weekend & anomaly analysis'],
      };
    }

    // 7. DAILY AVERAGE SPENDING & BURN RATE
    if (
      q.includes('mỗi ngày') ||
      q.includes('bình quân') ||
      q.includes('trung bình') ||
      q.includes('daily') ||
      q.includes('run rate')
    ) {
      const f = ctx.forecast;
      const calendarAvg = Math.round(totalExpense / f.daysInMonth);

      const text = isVi
        ? `📊 **Tốc độ Chi tiêu Mỗi ngày (${ctx.selectedMonth})**\n` +
          `• **Tốc độ chi thực tế (${f.elapsedDays} ngày qua)**: **${formatVND(f.dailyBurnRate)} / ngày**\n` +
          `• **Bình quân theo lịch (${f.daysInMonth} ngày)**: **${formatVND(calendarAvg)} / ngày**\n` +
          `• **Định mức an toàn (${f.remainingDays} ngày còn lại)**: **${formatVND(f.safeToSpendPerDay)} / ngày**\n` +
          `💡 Để giữ tiết kiệm 20% thu nhập, hãy giữ mức chi dưới **${formatVND(
            Math.round((totalIncome * 0.8) / f.daysInMonth)
          )} / ngày**.`
        : `📊 **Daily Average Spending (${ctx.selectedMonth})**\n` +
          `• **Daily Burn Rate**: **${formatVND(f.dailyBurnRate)} / day**\n` +
          `• **Calendar Average**: **${formatVND(calendarAvg)} / day**\n` +
          `• **Safe Daily Allowance**: **${formatVND(f.safeToSpendPerDay)} / day**`;

      return {
        text,
        evidence: `Tính trên ${f.elapsedDays}/${f.daysInMonth} ngày của tháng ${ctx.selectedMonth}`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Gợi ý cách tiết kiệm tiền', 'Tôi có bị lố ngân sách không?']
          : ['Cash-flow forecast', 'Savings advice', 'Am I over budget?'],
      };
    }

    // 8. FINANCIAL HEALTH SCORE
    if (
      q.includes('sức khỏe') ||
      q.includes('điểm') ||
      q.includes('health') ||
      q.includes('đánh giá') ||
      q.includes('score')
    ) {
      let score = 70;
      if (totalIncome > 0) {
        if (expenseRate <= 50) score += 25;
        else if (expenseRate <= 70) score += 15;
        else if (expenseRate <= 85) score += 5;
        else score -= 20;
      }
      if (netCashFlow > 0) score += 5;
      if (totalIncome > 0 && ctx.forecast.projectedMonthEndCashFlow < 0) score -= 10;
      score = Math.min(100, Math.max(20, score));

      const ratingText = score >= 85 ? 'Rất tốt' : score >= 70 ? 'Khá tốt' : score >= 50 ? 'Trung bình' : 'Cần cải thiện';

      const text = isVi
        ? `⭐ **Điểm Sức khỏe Tài chính (${ctx.selectedMonth}): ${score}/100 (${ratingText})**\n` +
          `• **Tỷ lệ tiết kiệm**: **${100 - expenseRate}%** (Dòng tiền dư: **${formatVND(netCashFlow)}**)\n` +
          `• **Tốc độ đốt tiền**: **${formatVND(ctx.forecast.dailyBurnRate)}/ngày** (Dự báo cuối tháng: **${formatVND(ctx.forecast.projectedMonthEndExpense)}**)\n` +
          `• **Định mức an toàn còn lại**: **${formatVND(ctx.forecast.safeToSpendPerDay)}/ngày**\n` +
          `🎯 Duy trì tích lũy trên 20% mỗi tháng để xây dựng quỹ dự phòng 3–6 tháng sinh hoạt phí.`
        : `⭐ **Financial Health Score (${ctx.selectedMonth}): ${score}/100 (${ratingText})**\n` +
          `• **Savings rate**: **${100 - expenseRate}%**\n` +
          `• **Safe Daily Spend**: **${formatVND(ctx.forecast.safeToSpendPerDay)}/day**`;

      return {
        text,
        evidence: `Tổng hợp điểm dựa trên tỷ lệ chi tiêu ${expenseRate}%, tốc độ đốt tiền và dòng tiền ${formatVND(netCashFlow)}`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Gợi ý cách tiết kiệm tiền', 'Tôi có bị lố ngân sách không?']
          : ['Cash-flow forecast', 'Savings advice', 'Budget status'],
      };
    }

    // 9. MONTH-OVER-MONTH COMPARISON
    if (
      q.includes('so sánh') ||
      q.includes('tháng trước') ||
      q.includes('tăng hay giảm') ||
      q.includes('compare')
    ) {
      const diff = ctx.mom.diffAmount;
      const pct = Math.round(ctx.mom.percentageChange * 100);
      const isUp = diff > 0;

      const text = isVi
        ? `📈 **So sánh Cùng kỳ ${ctx.mom.daysCompared} ngày (${ctx.selectedMonth} vs ${ctx.prevMonth})**\n` +
          `• **Tháng này (${ctx.selectedMonth})**: **${formatVND(ctx.mom.currentPeriodExpense)}**\n` +
          `• **Tháng trước (${ctx.prevMonth})**: **${formatVND(ctx.mom.previousPeriodExpense)}**\n` +
          `• **Biến động**: ${isUp ? `Tăng **${formatVND(diff)}** (+${pct}%)` : `Giảm **${formatVND(Math.abs(diff))}** (${pct}%)`}\n` +
          `💡 ${
            isUp
              ? 'Chi tiêu đang tăng nhanh hơn tháng trước. Hãy rà soát lại các khoản chi đột biến.'
              : 'Rất tốt! Bạn đang kiểm soát tốc độ chi tiêu tiết kiệm hơn cùng kỳ tháng trước.'
          }`
        : `📈 **Period Comparison (${ctx.mom.daysCompared} days: ${ctx.selectedMonth} vs ${ctx.prevMonth})**\n` +
          `• **Current**: **${formatVND(ctx.mom.currentPeriodExpense)}**\n` +
          `• **Previous**: **${formatVND(ctx.mom.previousPeriodExpense)}**\n` +
          `• **Change**: ${isUp ? `+${formatVND(diff)} (+${pct}%)` : `-${formatVND(Math.abs(diff))} (${pct}%)`}`;

      return {
        text,
        evidence: `So sánh cùng kỳ ${ctx.mom.daysCompared} ngày giữa ${ctx.selectedMonth} và ${ctx.prevMonth}`,
        suggestions: isVi
          ? ['Dự báo dòng tiền cuối tháng', 'Tháng này tiêu nhiều nhất vào đâu?', 'Gợi ý cách tiết kiệm tiền']
          : ['Cash-flow forecast', 'Top expenses this month', 'Savings tips'],
      };
    }

    // 10. GENERAL FINANCIAL INQUIRIES & DEFAULT CONVERSATIONAL RESPONSE
    const text = isVi
      ? `📋 **Tổng quan Tài chính Tháng ${ctx.selectedMonth}**\n` +
        `• **Thu nhập & Chi tiêu**: Thu **${formatVND(totalIncome)}** | Đã chi **${formatVND(totalExpense)}**\n` +
        `• **Số dư hiện tại**: **${formatVND(netCashFlow)}** (Dự báo cuối tháng: **${formatVND(ctx.forecast.projectedMonthEndCashFlow)}**)\n` +
        `• **Định mức an toàn còn lại**: **${formatVND(ctx.forecast.safeToSpendPerDay)} / ngày**\n` +
        `• **Chi nhiều nhất**: **${topCatName}** (**${formatVND(topCatAmount)}**)\n` +
        `💡 Hãy giữ mức chi dưới **${formatVND(ctx.forecast.safeToSpendPerDay)}/ngày** trong ${ctx.forecast.remainingDays} ngày còn lại để đảm bảo mục tiêu tích lũy.`
      : `📋 **Financial Snapshot (${ctx.selectedMonth})**\n` +
        `• **Income**: **${formatVND(totalIncome)}** | **Spending**: **${formatVND(totalExpense)}**\n` +
        `• **Cash Flow**: **${formatVND(netCashFlow)}** (Safe daily: **${formatVND(ctx.forecast.safeToSpendPerDay)}/day**)`;

    return {
      text,
      evidence: `Tổng kết & dự báo dữ liệu tháng ${ctx.selectedMonth}`,
      suggestions: isVi
        ? ['Dự báo dòng tiền cuối tháng', 'Phân tích thói quen cuối tuần & đột biến', 'Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính']
        : ['Month-end cash flow forecast', 'Weekend & anomaly analysis', 'Savings tips', 'Financial health score'],
    };
  }

  private static generateSuggestions(_query: string, _ctx: QwenFinancialContext): string[] {
    return [
      'Dự báo dòng tiền cuối tháng',
      'Tháng này tôi tiêu nhiều nhất vào đâu?',
      'Phân tích thói quen cuối tuần & đột biến',
      'Gợi ý cách tiết kiệm tiền',
    ];
  }
}
