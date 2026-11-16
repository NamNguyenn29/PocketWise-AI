import { detectFinancialInsights } from '../src/ai/insights/patternDetector';
import { Transaction } from '../src/domain/entities/transaction';
import { Budget } from '../src/domain/entities/budget';
import { MonthlyIncome } from '../src/domain/entities/income';

describe('Pattern Detector & AI Insights (Phase 7)', () => {
  it('detects budget overrun and attaches deterministic evidence object', () => {
    const budgets: Budget[] = [
      {
        id: 'b_food',
        month: '2026-11',
        categoryId: 'cat_food',
        limitAmount: 500000,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'tx_1',
        uid: 'u1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 650000, // Exceeds 500k limit
        transactionDate: '2026-11-10',
        source: 'manual',
        createdAt: '2026-11-10T00:00:00Z',
        updatedAt: '2026-11-10T00:00:00Z',
      },
    ];

    const insights = detectFinancialInsights(
      '2026-11',
      '2026-10',
      null,
      budgets,
      transactions
    );

    const overrunInsight = insights.find((i) => i.kind === 'budget_tip');
    expect(overrunInsight).toBeDefined();
    expect(overrunInsight?.title).toContain('Vượt hạn mức');
    expect(overrunInsight?.evidence).toHaveLength(1);
    expect(overrunInsight?.evidence[0].period).toBe('2026-11');
    expect(overrunInsight?.evidence[0].value).toContain('650');
    expect(overrunInsight?.evidence[0].value).toContain('₫');
  });

  it('detects strong savings rate achievement with verified evidence', () => {
    const income: MonthlyIncome = {
      id: '2026-11',
      amount: 20000000, // 20M
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };

    const transactions: Transaction[] = [
      {
        id: 'tx_1',
        uid: 'u1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 4000000, // 4M -> 80% savings rate
        transactionDate: '2026-11-12',
        source: 'manual',
        createdAt: '2026-11-12T00:00:00Z',
        updatedAt: '2026-11-12T00:00:00Z',
      },
    ];

    const insights = detectFinancialInsights(
      '2026-11',
      '2026-10',
      income,
      [],
      transactions
    );

    const savingsInsight = insights.find((i) => i.kind === 'saving_tip');
    expect(savingsInsight).toBeDefined();
    expect(savingsInsight?.title).toContain('tiết kiệm');
    expect(savingsInsight?.evidence[0].value).toBe('80%');
  });
});
