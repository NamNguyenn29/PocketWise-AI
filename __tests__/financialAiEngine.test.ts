import { FinancialAiEngine } from '../src/ai/assistant/financialAiEngine';
import { Transaction } from '../src/domain/entities/transaction';
import { MonthlyIncome } from '../src/domain/entities/income';
import { Budget } from '../src/domain/entities/budget';

describe('FinancialAiEngine (On-Device Financial Intelligence)', () => {
  const dummyIncome: MonthlyIncome = {
    id: '2026-11',
    amount: 25000000,
    otherIncome: 5000000,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  };

  const dummyTransactions: Transaction[] = [
    {
      id: 'tx_1',
      uid: 'user_123',
      type: 'expense',
      amount: 4500000,
      categoryId: 'cat_food',
      merchantName: 'Siêu thị WinMart',
      transactionDate: '2026-11-05',
      source: 'receipt',
      createdAt: '2026-11-05T10:00:00Z',
      updatedAt: '2026-11-05T10:00:00Z',
    },
    {
      id: 'tx_2',
      uid: 'user_123',
      type: 'expense',
      amount: 2000000,
      categoryId: 'cat_transport',
      merchantName: 'Grab',
      transactionDate: '2026-11-10',
      source: 'manual',
      createdAt: '2026-11-10T10:00:00Z',
      updatedAt: '2026-11-10T10:00:00Z',
    },
  ];

  const dummyBudgets: Budget[] = [
    {
      id: 'b_food',
      categoryId: 'cat_food',
      month: '2026-11',
      limitAmount: 5000000,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ];

  it('correctly processes category spend inquiry for food', () => {
    const res = FinancialAiEngine.processQuery(
      'Tháng này tôi tiêu ăn uống hết bao nhiêu?',
      '2026-11',
      dummyIncome,
      dummyBudgets,
      dummyTransactions,
      'vi'
    );

    expect(res.intent).toBe('category_spend');
    expect(res.replyText).toContain('Ăn uống');
    expect(res.replyText).toContain('4.500.000');
    expect(res.evidenceText).toContain('2026-11');
  });

  it('correctly checks budget status and reports safe limits', () => {
    const res = FinancialAiEngine.processQuery(
      'Tôi có bị vượt ngân sách không?',
      '2026-11',
      dummyIncome,
      dummyBudgets,
      dummyTransactions,
      'vi'
    );

    expect(res.intent).toBe('budget_status');
    expect(res.replyText).toContain('an toàn');
  });

  it('correctly calculates financial health score and 50/30/20 advice', () => {
    const res = FinancialAiEngine.processQuery(
      'Đánh giá điểm sức khỏe tài chính của tôi',
      '2026-11',
      dummyIncome,
      dummyBudgets,
      dummyTransactions,
      'vi'
    );

    expect(res.intent).toBe('health_score');
    expect(res.score).toBeGreaterThanOrEqual(50);
    expect(res.replyText).toContain('/100');
  });

  it('provides actionable savings advice based on real numbers', () => {
    const res = FinancialAiEngine.processQuery(
      'Tôi có thể tiết kiệm thêm bằng cách nào?',
      '2026-11',
      dummyIncome,
      dummyBudgets,
      dummyTransactions,
      'vi'
    );

    expect(res.intent).toBe('savings_advice');
    expect(res.replyText).toContain('tiết kiệm');
    expect(res.evidenceText).toContain('50/30/20');
  });

  it('calculates average daily burn rate', () => {
    const res = FinancialAiEngine.processQuery(
      'Mỗi ngày tôi tiêu bao nhiêu tiền?',
      '2026-11',
      dummyIncome,
      dummyBudgets,
      dummyTransactions,
      'vi'
    );

    expect(res.intent).toBe('daily_average');
    expect(res.replyText).toContain('Bình quân mỗi ngày');
  });
});
