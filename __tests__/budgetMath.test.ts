import {
  calculateBudgetProgress,
  compareEquivalentPeriods,
} from '../src/domain/services/budgetMath.service';
import { Transaction } from '../src/domain/entities/transaction';

describe('Budget Math & MoM Comparison (Phase 6)', () => {
  it('calculates budget progress, remaining amount and over-budget flag correctly', () => {
    // 1. Under budget (spent 600k / limit 1M)
    const progressNormal = calculateBudgetProgress('cat_food', 1000000, 600000);
    expect(progressNormal.spentAmount).toBe(600000);
    expect(progressNormal.remainingAmount).toBe(400000);
    expect(progressNormal.utilizationRate).toBe(0.6);
    expect(progressNormal.isOverBudget).toBe(false);

    // 2. Over budget (spent 1.2M / limit 1M)
    const progressOver = calculateBudgetProgress('cat_food', 1000000, 1200000);
    expect(progressOver.remainingAmount).toBe(-200000);
    expect(progressOver.utilizationRate).toBe(1.2);
    expect(progressOver.isOverBudget).toBe(true);
  });

  it('compares spending across equivalent date intervals (MoM)', () => {
    const transactions: Transaction[] = [
      // November: Day 5 (100k) + Day 10 (200k) + Day 25 (999k - should be excluded if comparing up to day 14)
      {
        id: 't_nov_1',
        uid: 'user_1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 100000,
        transactionDate: '2026-11-05',
        source: 'manual',
        createdAt: '2026-11-05T00:00:00Z',
        updatedAt: '2026-11-05T00:00:00Z',
      },
      {
        id: 't_nov_2',
        uid: 'user_1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 200000,
        transactionDate: '2026-11-10',
        source: 'manual',
        createdAt: '2026-11-10T00:00:00Z',
        updatedAt: '2026-11-10T00:00:00Z',
      },
      {
        id: 't_nov_late',
        uid: 'user_1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 999000,
        transactionDate: '2026-11-25',
        source: 'manual',
        createdAt: '2026-11-25T00:00:00Z',
        updatedAt: '2026-11-25T00:00:00Z',
      },
      // October: Day 3 (150k) + Day 12 (100k) = 250k
      {
        id: 't_oct_1',
        uid: 'user_1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 150000,
        transactionDate: '2026-10-03',
        source: 'manual',
        createdAt: '2026-10-03T00:00:00Z',
        updatedAt: '2026-10-03T00:00:00Z',
      },
      {
        id: 't_oct_2',
        uid: 'user_1',
        type: 'expense',
        categoryId: 'cat_food',
        amount: 100000,
        transactionDate: '2026-10-12',
        source: 'manual',
        createdAt: '2026-10-12T00:00:00Z',
        updatedAt: '2026-10-12T00:00:00Z',
      },
    ];

    // Compare up to Day 14
    const mom = compareEquivalentPeriods('2026-11', '2026-10', transactions, 14);

    expect(mom.daysCompared).toBe(14);
    expect(mom.currentPeriodExpense).toBe(300000); // 100k + 200k (excludes 999k on Day 25)
    expect(mom.previousPeriodExpense).toBe(250000); // 150k + 100k
    expect(mom.diffAmount).toBe(50000); // 300k - 250k
    expect(mom.percentageChange).toBe(0.2); // +20%
  });
});
