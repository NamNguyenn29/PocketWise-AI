import {
  computeMonthlySummary,
  filterTransactionsByMonth,
  calculateTotalExpenses,
  calculateCategoryExpenses,
} from '../src/domain/services/financialMath.service';
import { Transaction } from '../src/domain/entities/transaction';
import { MonthlyIncome } from '../src/domain/entities/income';

describe('Financial Math Service (Phase 2)', () => {
  const sampleTransactions: Transaction[] = [
    {
      id: 'tx_1',
      uid: 'user_1',
      type: 'expense',
      categoryId: 'cat_food',
      amount: 45000,
      transactionDate: '2026-11-05',
      source: 'manual',
      createdAt: '2026-11-05T12:00:00Z',
      updatedAt: '2026-11-05T12:00:00Z',
    },
    {
      id: 'tx_2',
      uid: 'user_1',
      type: 'expense',
      categoryId: 'cat_food',
      amount: 55000,
      transactionDate: '2026-11-10',
      source: 'receipt',
      createdAt: '2026-11-10T12:00:00Z',
      updatedAt: '2026-11-10T12:00:00Z',
    },
    {
      id: 'tx_3',
      uid: 'user_1',
      type: 'expense',
      categoryId: 'cat_transport',
      amount: 100000,
      transactionDate: '2026-11-12',
      source: 'manual',
      createdAt: '2026-11-12T12:00:00Z',
      updatedAt: '2026-11-12T12:00:00Z',
    },
    // Soft-deleted transaction
    {
      id: 'tx_deleted',
      uid: 'user_1',
      type: 'expense',
      categoryId: 'cat_food',
      amount: 999999,
      transactionDate: '2026-11-08',
      source: 'manual',
      createdAt: '2026-11-08T12:00:00Z',
      updatedAt: '2026-11-08T12:00:00Z',
      deletedAt: '2026-11-08T13:00:00Z',
    },
    // Transaction in another month
    {
      id: 'tx_prev_month',
      uid: 'user_1',
      type: 'expense',
      categoryId: 'cat_food',
      amount: 300000,
      transactionDate: '2026-10-25',
      source: 'manual',
      createdAt: '2026-10-25T12:00:00Z',
      updatedAt: '2026-10-25T12:00:00Z',
    },
  ];

  it('filters active transactions correctly by month and ignores soft-deleted ones', () => {
    const novTxs = filterTransactionsByMonth(sampleTransactions, '2026-11');
    expect(novTxs).toHaveLength(3);
    expect(novTxs.map((t) => t.id)).toEqual(['tx_1', 'tx_2', 'tx_3']);
  });

  it('calculates total expense deterministically', () => {
    const novTxs = filterTransactionsByMonth(sampleTransactions, '2026-11');
    const total = calculateTotalExpenses(novTxs);
    // 45000 + 55000 + 100000 = 200000
    expect(total).toBe(200000);
  });

  it('calculates category breakdown accurately', () => {
    const novTxs = filterTransactionsByMonth(sampleTransactions, '2026-11');
    const breakdown = calculateCategoryExpenses(novTxs);
    expect(breakdown.cat_food).toBe(100000); // 45000 + 55000
    expect(breakdown.cat_transport).toBe(100000);
  });

  it('computes full monthly summary with income and positive savings rate', () => {
    const income: MonthlyIncome = {
      id: '2026-11',
      amount: 10000000, // 10M VND
      otherIncome: 2000000, // 2M VND
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };

    const summary = computeMonthlySummary('2026-11', income, sampleTransactions);

    expect(summary.month).toBe('2026-11');
    expect(summary.totalIncome).toBe(12000000);
    expect(summary.totalExpense).toBe(200000);
    expect(summary.estimatedCashFlow).toBe(11800000);
    // (11800000 / 12000000) = 0.983
    expect(summary.savingsRate).toBe(0.983);
    expect(summary.transactionCount).toBe(3);
  });

  it('handles zero income safely without division by zero', () => {
    const summary = computeMonthlySummary('2026-11', null, sampleTransactions);
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpense).toBe(200000);
    expect(summary.estimatedCashFlow).toBe(-200000);
    expect(summary.savingsRate).toBe(0);
  });

  it('handles empty months with 0 transactions', () => {
    const summary = computeMonthlySummary('2026-12', null, sampleTransactions);
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpense).toBe(0);
    expect(summary.estimatedCashFlow).toBe(0);
    expect(summary.savingsRate).toBe(0);
    expect(summary.transactionCount).toBe(0);
  });
});
