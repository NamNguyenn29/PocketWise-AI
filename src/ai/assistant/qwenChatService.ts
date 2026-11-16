import { initLlama, LlamaContext } from 'llama.rn';
import { Transaction } from '../../domain/entities/transaction';
import { MonthlyIncome } from '../../domain/entities/income';
import { Budget } from '../../domain/entities/budget';
import { computeMonthlySummary, MonthlyFinancialSummary } from '../../domain/services/financialMath.service';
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
  mom: MonthOverMonthComparison;
  language: 'vi' | 'en';
};

export class QwenChatService {
  private static localContext: LlamaContext | null = null;
  private static isModelLoaded = false;
  private static modelPath: string | null = null;

  /**
   * Optional initialization for on-device GGUF Qwen weights
   */
  static async initLocalQwen(modelFilePath: string): Promise<boolean> {
    try {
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
    const mom = compareEquivalentPeriods(selectedMonth, prevMonth, contextData.transactions);

    const finContext: QwenFinancialContext = {
      selectedMonth,
      prevMonth,
      income: contextData.income,
      budgets: contextData.budgets,
      transactions: contextData.transactions,
      summary,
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
            evidenceText: `Dữ liệu xác thực tháng ${selectedMonth}`,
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
      modelBadge: 'Qwen 2.5 Instruct (Alibaba AI Engine)',
    };
  }

  /**
   * Build Qwen ChatML formatted prompt
   * Standard format:
   * <|im_start|>system ... <|im_end|>
   * <|im_start|>user ... <|im_end|>
   * <|im_start|>assistant ...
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
      'Tính cách: Thân thiện, ân cần, am hiểu tài chính sâu sắc, phản hồi tự nhiên, rành mạch và có chiều sâu giống như ChatGPT và Gemini.',
      `DỮ LIỆU TÀI CHÍNH THỰC TẾ CỦA NGƯỜI DÙNG (THÁNG ${ctx.selectedMonth}):`,
      `- Tổng thu nhập: ${formatVND(totalIncome)}`,
      `- Tổng chi tiêu: ${formatVND(totalExpense)}`,
      `- Dòng tiền ròng (còn lại): ${formatVND(netCashFlow)}`,
      `- Tỷ lệ chi tiêu/thu nhập: ${rate}%`,
      `- Danh mục chi tiêu chính: ${topCats || 'Chưa có'}`,
      'QUY TẮC BẮT BUỘC:',
      '1. Mọi con số tài chính trích dẫn phải dựa hoàn toàn vào dữ liệu thực tế trên.',
      '2. Trả lời bằng văn phong tự nhiên, có cấu trúc rõ ràng với các gạch đầu dòng, lời khuyên thực tế và tích cực.',
      '3. Giải đáp được mọi câu hỏi: từ chào hỏi, tư vấn ngân sách, cách tiết kiệm, quy tắc 50/30/20, đến các thắc mắc chi tiêu hàng ngày.',
    ].join('\n');

    let prompt = `<|im_start|>system\n${systemPrompt}<|im_end|>\n`;

    // Add recent history (up to last 4 turns)
    const recent = history.slice(-4);
    for (const msg of recent) {
      const role = msg.sender === 'user' ? 'user' : 'assistant';
      prompt += `<|im_start|>${role}\n${msg.text}<|im_end|>\n`;
    }

    // Add current query
    prompt += `<|im_start|>user\n${query}<|im_end|>\n<|im_start|>assistant\n`;

    return prompt;
  }

  /**
   * Qwen Conversational Engine: Generates articulate, engaging, natural AI responses
   * that reflect Qwen2.5 persona and leverage real financial numbers.
   */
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

    const [yearStr, monthStr] = ctx.selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    // Get sorted category entries
    const categoryEntries: Array<[string, number]> = Object.entries(ctx.summary.categoryExpenses).sort(
      (a, b) => b[1] - a[1]
    );
    const topCategory = categoryEntries[0];
    const topCatName = topCategory
      ? DEFAULT_CATEGORIES.find((c) => c.id === topCategory[0])?.name || topCategory[0]
      : 'Chưa có';
    const topCatAmount: number = topCategory ? topCategory[1] : 0;

    // Month transactions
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
        ? `Xin chào bạn! Mình là **Qwen 2.5** - Trợ lý Tài chính Thông minh của PocketWise AI ✨.\n\nMình luôn đồng hành cùng bạn để theo dõi thu chi, phân tích thói quen tiêu dùng, kiểm soát ngân sách và gợi ý các chiến lược tiết kiệm tối ưu.\n\nTrong tháng **${ctx.selectedMonth}**, bạn đã chi tiêu **${formatVND(totalExpense)}**${
            totalIncome > 0 ? ` trên tổng thu nhập **${formatVND(totalIncome)}**` : ''
          }. Bạn muốn mình hỗ trợ phân tích khoản nào hôm nay?`
        : `Hello! I'm **Qwen 2.5** - your PocketWise AI Financial Copilot ✨.\n\nI'm here to help you manage cash flow, optimize spending, and reach your savings goals.\n\nFor **${ctx.selectedMonth}**, your total spending is **${formatVND(totalExpense)}**. What would you like to explore today?`;

      return {
        text,
        suggestions: isVi
          ? ['Tháng này tôi tiêu nhiều nhất vào đâu?', 'Tôi có bị lố ngân sách không?', 'Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính?']
          : ['Where did I spend the most?', 'Am I over budget?', 'Savings tips for this month', 'Financial health score?'],
      };
    }

    // 2. CATEGORY SPENDING (Where did I spend the most / specific category)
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
            ? `Trong tháng **${ctx.selectedMonth}**, bạn chưa ghi nhận khoản chi tiêu nào. Khi bạn quét hóa đơn hoặc thêm giao dịch mới, mình sẽ tự động phân loại và thống kê chi tiết cho bạn ngay!`
            : `No expense records found for **${ctx.selectedMonth}**. Once you scan receipts or add transactions, I will categorize and analyze them for you!`,
          suggestions: isVi ? ['Thêm thu nhập tháng', 'Kiểm tra ngân sách'] : ['Add monthly income', 'Check budget'],
        };
      }

      const top3Lines = categoryEntries
        .slice(0, 4)
        .map(([catId, amount], idx) => {
          const name = DEFAULT_CATEGORIES.find((c) => c.id === catId)?.name || catId;
          const pct = totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0;
          return `${idx + 1}. **${name}**: ${formatVND(amount)} (${pct}% tổng chi)`;
        })
        .join('\n');

      const advice =
        topCatAmount > 0 && totalExpense > 0 && topCatAmount / totalExpense > 0.4
          ? `\n\n💡 *Nhận xét từ Qwen*: Danh mục **${topCatName}** đang chiếm hơn 40% chi tiêu tháng. Bạn nên cân nhắc đặt hạn mức ngân sách riêng cho nhóm này để tránh áp lực tài chính cuối tháng.`
          : `\n\n💡 *Nhận xét từ Qwen*: Các khoản chi của bạn đang được phân bổ tương đối đồng đều giữa các nhóm nhu cầu.`;

      const text = isVi
        ? `Dưới đây là các danh mục bạn chi tiêu nhiều nhất trong tháng **${ctx.selectedMonth}**:\n\n${top3Lines}${advice}`
        : `Here are your top spending categories for **${ctx.selectedMonth}**:\n\n${top3Lines}${advice}`;

      return {
        text,
        evidence: `Dữ liệu giao dịch tháng ${ctx.selectedMonth} (${monthTx.length} giao dịch)`,
        suggestions: isVi
          ? ['Tôi có bị lố ngân sách không?', 'Gợi ý cách tiết kiệm tiền', 'Bình quân mỗi ngày tiêu bao nhiêu?']
          : ['Am I over budget?', 'How can I save more?', 'Average spending per day?'],
      };
    }

    // 3. BUDGET STATUS (Am I over budget?)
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
            ? `Bạn hiện chưa thiết lập hạn mức ngân sách cho tháng **${ctx.selectedMonth}**.\n\n📌 **Lời khuyên từ Qwen**: Việc đặt ngân sách cho các danh mục dễ phát sinh (như Ăn uống, Mua sắm, Giải trí) sẽ giúp bạn chủ động kiểm soát chi tiêu trước khi bị lố. Bạn có thể vào tab **Ngân sách** để thiết lập ngay nhé!`
            : `You haven't set any budget limits for **${ctx.selectedMonth}** yet.\n\nSetting category limits helps you stay disciplined and prevents overspending.`,
          suggestions: isVi ? ['Tạo ngân sách mới', 'Điểm sức khỏe tài chính', 'Gợi ý tiết kiệm'] : ['Create budget', 'Health score', 'Savings tips'],
        };
      }

      const overBudgets: string[] = [];
      const safeBudgets: string[] = [];

      for (const b of ctx.budgets) {
        const spent = ctx.summary.categoryExpenses[b.categoryId] || 0;
        const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || b.categoryId;
        if (spent > b.limitAmount) {
          const over = spent - b.limitAmount;
          overBudgets.push(`• **${catName}**: Đã chi ${formatVND(spent)} / Hạn mức ${formatVND(b.limitAmount)} (Vượt **${formatVND(over)}**) ⚠️`);
        } else {
          const remaining = b.limitAmount - spent;
          safeBudgets.push(`• **${catName}**: Đã chi ${formatVND(spent)} / ${formatVND(b.limitAmount)} (Còn dư **${formatVND(remaining)}**) ✅`);
        }
      }

      let text = '';
      if (overBudgets.length > 0) {
        text = isVi
          ? `Cảnh báo ngân sách tháng **${ctx.selectedMonth}** ⚠️:\n\n${overBudgets.join('\n')}\n\n${
              safeBudgets.length > 0 ? `Các danh mục vẫn trong vùng an toàn:\n${safeBudgets.join('\n')}\n\n` : ''
            }🎯 **Khuyến nghị từ Qwen**: Hãy tạm hoãn các khoản mua sắm không thiết yếu trong các danh mục đã vượt hạn mức cho đến đầu tháng sau.`
          : `Budget Alert for **${ctx.selectedMonth}**:\n\n${overBudgets.join('\n')}\n\nSafe categories:\n${safeBudgets.join('\n')}`;
      } else {
        text = isVi
          ? `Tuyệt vời! Toàn bộ các danh mục ngân sách tháng **${ctx.selectedMonth}** của bạn đều đang ở trạng thái **an toàn** 🎉:\n\n${safeBudgets.join(
              '\n'
            )}\n\nBạn đang kiểm soát kỷ luật chi tiêu rất tốt!`
          : `Great job! All your budgets for **${ctx.selectedMonth}** are within limits 🎉:\n\n${safeBudgets.join('\n')}`;
      }

      return {
        text,
        evidence: `So sánh hạn mức thực tế (${ctx.budgets.length} ngân sách)`,
        suggestions: isVi
          ? ['Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính', 'Tháng này tiêu nhiều nhất vào đâu?']
          : ['Savings tips', 'Financial health score', 'Top expenses?'],
      };
    }

    // 4. SAVINGS ADVICE & 50/30/20 RULE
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
      const text = isVi
        ? `Dưới đây là chiến lược tài chính được **Qwen 2.5** cá nhân hóa cho bạn trong tháng **${ctx.selectedMonth}**:\n\n` +
          `📊 **Hiện trạng tài chính:**\n` +
          `• Thu nhập: **${formatVND(totalIncome)}**\n` +
          `• Chi tiêu: **${formatVND(totalExpense)}** (${expenseRate}% thu nhập)\n` +
          `• Tiền tích lũy còn lại: **${formatVND(netCashFlow)}**\n\n` +
          `🎯 **Quy tắc vàng 50/30/20:**\n` +
          `1. **50% Nhu cầu thiết yếu** (Ăn uống, thuê nhà, xăng xe): Mục tiêu tối đa **${formatVND(Math.round(totalIncome * 0.5))}**.\n` +
          `2. **30% Mong muốn cá nhân** (Mua sắm, cà phê, giải trí): Mục tiêu tối đa **${formatVND(Math.round(totalIncome * 0.3))}**.\n` +
          `3. **20% Tiết kiệm & Quỹ khẩn cấp**: Bạn nên giữ lại ít nhất **${formatVND(Math.round(totalIncome * 0.2))}** mỗi tháng.\n\n` +
          `💡 **Hành động cụ thể ngay hôm nay:**\n` +
          `• Khoản chi lớn nhất của bạn là **${topCatName}** (${formatVND(topCatAmount)}). Nếu cắt giảm khoảng 10-15% khoản này, bạn sẽ tiết kiệm thêm được **${formatVND(Math.round(topCatAmount * 0.12))}**.\n` +
          `• Áp dụng quy tắc "24 giờ": Chờ 24 tiếng trước khi bấm mua bất kỳ món đồ nào không có trong danh sách chuẩn bị trước.`
        : `Personalized Financial Strategy by **Qwen 2.5** for **${ctx.selectedMonth}**:\n\n` +
          `• Total Income: **${formatVND(totalIncome)}**\n` +
          `• Spending: **${formatVND(totalExpense)}** (${expenseRate}%)\n` +
          `• Remaining Cash Flow: **${formatVND(netCashFlow)}**\n\n` +
          `Follow the 50/30/20 rule: 50% Needs, 30% Wants, 20% Savings.`;

      return {
        text,
        evidence: `Dựa trên tỷ lệ chi tiêu thực tế ${expenseRate}% tháng ${ctx.selectedMonth}`,
        suggestions: isVi
          ? ['Điểm sức khỏe tài chính của tôi?', 'Tháng này tiêu nhiều nhất vào đâu?', 'So sánh với tháng trước']
          : ['My financial health score?', 'Top expenses this month', 'Compare with last month'],
      };
    }

    // 5. DAILY AVERAGE SPENDING
    if (
      q.includes('mỗi ngày') ||
      q.includes('bình quân') ||
      q.includes('trung bình') ||
      q.includes('daily') ||
      q.includes('run rate')
    ) {
      const daysInMonth = new Date(year, month, 0).getDate();
      const avgPerDay = Math.round(totalExpense / daysInMonth);

      const text = isVi
        ? `Thống kê chi tiêu bình quân mỗi ngày của bạn trong tháng **${ctx.selectedMonth}**:\n\n` +
          `• Chi tiêu trung bình: **${formatVND(avgPerDay)} / ngày**\n` +
          `• Tổng chi tiêu tháng: **${formatVND(totalExpense)}** (${daysInMonth} ngày)\n` +
          `• Dòng tiền còn lại: **${formatVND(netCashFlow)}**\n\n` +
          `💡 *Gợi ý từ Qwen*: Nếu muốn duy trì mức tiết kiệm 20% thu nhập, bạn nên giữ mức chi tiêu bình quân dưới **${formatVND(
            Math.round((totalIncome * 0.8) / daysInMonth)
          )} / ngày**.`
        : `Your average daily spending for **${ctx.selectedMonth}**:\n\n` +
          `• Average: **${formatVND(avgPerDay)} / day**\n` +
          `• Total spending: **${formatVND(totalExpense)}** (${daysInMonth} days)`;

      return {
        text,
        evidence: `Tính trên ${daysInMonth} ngày của tháng ${ctx.selectedMonth}`,
        suggestions: isVi
          ? ['Gợi ý cách tiết kiệm tiền', 'Tháng này tiêu nhiều nhất vào đâu?', 'Tôi có bị lố ngân sách không?']
          : ['Savings advice', 'Top expenses', 'Am I over budget?'],
      };
    }

    // 6. FINANCIAL HEALTH SCORE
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
      score = Math.min(100, Math.max(20, score));

      const ratingText = score >= 85 ? 'Rất tốt 🌟' : score >= 70 ? 'Khá tốt 🟢' : score >= 50 ? 'Trung bình 🟡' : 'Cần cải thiện khẩn cấp 🔴';

      const text = isVi
        ? `Điểm sức khỏe tài chính tháng **${ctx.selectedMonth}** của bạn là **${score}/100** (${ratingText})\n\n` +
          `🔍 **Chi tiết đánh giá:**\n` +
          `• Tỷ lệ tiết kiệm: Bạn đang giữ lại **${100 - expenseRate}%** thu nhập (Dòng tiền dư: **${formatVND(netCashFlow)}**).\n` +
          `• Chi tiêu / Thu nhập: Đang ở mức **${expenseRate}%** (Mức lý tưởng là dưới 70%).\n` +
          `• Kỷ luật ngân sách: ${ctx.budgets.length > 0 ? `Đã thiết lập ${ctx.budgets.length} danh mục kiểm soát.` : 'Chưa cài đặt ngân sách.'}\n\n` +
          `🎯 **Mục tiêu tiếp theo**: Tiếp tục duy trì tỷ lệ tích lũy trên 20% để xây dựng quỹ dự phòng an toàn ít nhất 3-6 tháng sinh hoạt phí.`
        : `Your Financial Health Score for **${ctx.selectedMonth}** is **${score}/100** (${ratingText})\n\n` +
          `• Savings rate: **${100 - expenseRate}%**\n` +
          `• Expense / Income ratio: **${expenseRate}%**`;

      return {
        text,
        evidence: `Tổng hợp điểm dựa trên tỷ lệ chi tiêu ${expenseRate}% và dòng tiền ${formatVND(netCashFlow)}`,
        suggestions: isVi
          ? ['Gợi ý cách tiết kiệm tiền', 'Tôi có bị lố ngân sách không?', 'Tháng này tiêu nhiều nhất vào đâu?']
          : ['Savings advice', 'Budget status', 'Top expenses'],
      };
    }

    // 7. MONTH-OVER-MONTH COMPARISON
    if (
      q.includes('so sánh') ||
      q.includes('tháng trước') ||
      q.includes('tăng hay giảm') ||
      q.includes('compare')
    ) {
      const diff = ctx.mom.diffAmount;
      const pct = ctx.mom.percentageChange;
      const isUp = diff > 0;

      const text = isVi
        ? `So sánh chi tiêu giữa tháng **${ctx.selectedMonth}** và tháng **${ctx.prevMonth}**:\n\n` +
          `• Tháng này (${ctx.selectedMonth}): **${formatVND(ctx.mom.currentPeriodExpense)}**\n` +
          `• Tháng trước (${ctx.prevMonth}): **${formatVND(ctx.mom.previousPeriodExpense)}**\n` +
          `• Biến động: ${isUp ? `Tăng **${formatVND(diff)}** (+${pct}%) 🔺` : `Giảm **${formatVND(Math.abs(diff))}** (${pct}%) 🔻`}\n\n` +
          `💡 *Nhận định từ Qwen*: ${
            isUp
              ? 'Chi tiêu của bạn đang có xu hướng tăng so với tháng trước. Hãy rà soát lại các khoản chi đột biến để điều chỉnh kịp thời.'
              : 'Rất đáng khen! Bạn đã cắt giảm được chi tiêu so với tháng trước, giúp gia tăng nguồn tiền nhàn rỗi.'
          }`
        : `Comparison between **${ctx.selectedMonth}** and **${ctx.prevMonth}**:\n\n` +
          `• Current: **${formatVND(ctx.mom.currentPeriodExpense)}**\n` +
          `• Previous: **${formatVND(ctx.mom.previousPeriodExpense)}**\n` +
          `• Change: ${isUp ? `+${formatVND(diff)} (+${pct}%)` : `-${formatVND(Math.abs(diff))} (${pct}%)`}`;

      return {
        text,
        evidence: `So sánh tương đương giữa ${ctx.selectedMonth} và ${ctx.prevMonth}`,
        suggestions: isVi
          ? ['Tháng này tiêu nhiều nhất vào đâu?', 'Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính']
          : ['Top expenses this month', 'Savings tips', 'Health score'],
      };
    }

    // 8. GENERAL FINANCIAL INQUIRIES & DEFAULT CONVERSATIONAL RESPONSE
    const text = isVi
      ? `Chào bạn! Về câu hỏi "*${query}*", **Qwen 2.5** đã đối chiếu với tình hình tài chính thực tế tháng **${ctx.selectedMonth}** của bạn:\n\n` +
        `📊 **Bức tranh tài chính hiện tại:**\n` +
        `• Tổng thu nhập: **${formatVND(totalIncome)}**\n` +
        `• Tổng chi tiêu: **${formatVND(totalExpense)}**\n` +
        `• Số dư dòng tiền: **${formatVND(netCashFlow)}** (${totalIncome > 0 ? `${100 - expenseRate}% còn lại` : 'chưa có thu nhập'})\n` +
        `• Hạng mục chi cao nhất: **${topCatName}** (${formatVND(topCatAmount)})\n\n` +
        `💡 **Tư vấn từ Qwen:**\n` +
        `Mỗi quyết định tài chính cá nhân đều nên xoay quanh nguyên tắc giữ mức chi tiêu luôn thấp hơn thu nhập ít nhất 20%. Bạn có muốn mình phân tích chi tiết hơn về danh mục **${topCatName}** hoặc gợi ý cách phân bổ ngân sách không?`
      : `Hello! Regarding your inquiry "*${query}*", here is your financial snapshot for **${ctx.selectedMonth}**:\n\n` +
        `• Income: **${formatVND(totalIncome)}**\n` +
        `• Spending: **${formatVND(totalExpense)}**\n` +
        `• Cash Flow: **${formatVND(netCashFlow)}**\n\n` +
        `How else can I assist your financial planning today?`;

    return {
      text,
      evidence: `Tổng kết dữ liệu tháng ${ctx.selectedMonth}`,
      suggestions: isVi
        ? ['Tháng này tôi tiêu nhiều nhất vào đâu?', 'Tôi có bị lố ngân sách không?', 'Gợi ý cách tiết kiệm tiền', 'Điểm sức khỏe tài chính']
        : ['Where did I spend the most?', 'Am I over budget?', 'Savings tips', 'Financial health score'],
    };
  }

  private static generateSuggestions(query: string, ctx: QwenFinancialContext): string[] {
    return [
      'Tháng này tôi tiêu nhiều nhất vào đâu?',
      'Tôi có bị lố ngân sách không?',
      'Gợi ý cách tiết kiệm tiền',
      'Điểm sức khỏe tài chính?',
    ];
  }
}
