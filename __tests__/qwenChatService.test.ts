import { QwenChatService, ChatMessage } from '../src/ai/assistant/qwenChatService';
import { Transaction } from '../src/domain/entities/transaction';
import { MonthlyIncome } from '../src/domain/entities/income';
import { Budget } from '../src/domain/entities/budget';

describe('QwenChatService (Qwen 2.5 Conversational Assistant)', () => {
  const dummyIncome: MonthlyIncome = {
    id: '2026-11',
    amount: 30000000,
    otherIncome: 5000000,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  };

  const dummyTransactions: Transaction[] = [
    {
      id: 'tx_1',
      uid: 'user_1',
      type: 'expense',
      amount: 4500000,
      categoryId: 'cat_food',
      merchantName: 'Lẩu 79K & Trái Cây Chấm Muối',
      transactionDate: '2026-11-05',
      source: 'receipt',
      createdAt: '2026-11-05T10:00:00Z',
      updatedAt: '2026-11-05T10:00:00Z',
    },
    {
      id: 'tx_2',
      uid: 'user_1',
      type: 'expense',
      amount: 1500000,
      categoryId: 'cat_transport',
      merchantName: 'Grab Car',
      transactionDate: '2026-11-10',
      source: 'manual',
      createdAt: '2026-11-10T10:00:00Z',
      updatedAt: '2026-11-10T10:00:00Z',
    },
  ];

  const dummyBudgets: Budget[] = [
    {
      id: 'b_1',
      categoryId: 'cat_food',
      month: '2026-11',
      limitAmount: 6000000,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ];

  it('greets user with Qwen 2.5 persona and financial summary context', async () => {
    const res = await QwenChatService.reply(
      'Xin chào bạn là ai vậy?',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('Qwen 2.5');
    expect(res.replyText).toContain('PocketWise AI');
    expect(res.modelBadge).toContain('Qwen 2.5');
    expect(res.suggestions.length).toBeGreaterThan(0);
  });

  it('provides detailed category breakdown using verified integer VND figures', async () => {
    const res = await QwenChatService.reply(
      'Tháng này tôi tiêu nhiều nhất vào đâu?',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('Ăn uống');
    expect(res.replyText).toContain('4.500.000');
    expect(res.evidenceText).toContain('2026-11');
  });

  it('answers budget safety status correctly', async () => {
    const res = await QwenChatService.reply(
      'Tôi có bị vượt ngân sách không?',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('an toàn');
    expect(res.replyText).toContain('Ăn uống');
    expect(res.replyText).toContain('4.500.000');
  });

  it('provides 50/30/20 financial advice with concrete numbers based on income', async () => {
    const res = await QwenChatService.reply(
      'Gợi ý cách tiết kiệm tiền và phân bổ chi tiêu',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('50/30/20');
    expect(res.replyText).toContain('35.000.000'); // 30m + 5m
    expect(res.replyText).toContain('Tiết kiệm');
  });

  it('calculates average daily spend accurately', async () => {
    const res = await QwenChatService.reply(
      'Bình quân mỗi ngày tôi tiêu bao nhiêu tiền?',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('/ ngày');
    expect(res.evidenceText).toContain('ngày');
  });

  it('evaluates financial health score out of 100', async () => {
    const res = await QwenChatService.reply(
      'Điểm sức khỏe tài chính của tôi là bao nhiêu?',
      [],
      {
        selectedMonth: '2026-11',
        income: dummyIncome,
        budgets: dummyBudgets,
        transactions: dummyTransactions,
        language: 'vi',
      }
    );

    expect(res.replyText).toContain('/100');
  });
});
