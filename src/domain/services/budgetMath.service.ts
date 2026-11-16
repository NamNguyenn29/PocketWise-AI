import { Transaction } from '../entities/transaction';

export type BudgetProgress = {
  categoryId: string;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  utilizationRate: number; // 0..N
  isOverBudget: boolean;
};

export type MonthOverMonthComparison = {
  currentPeriodExpense: number;
  previousPeriodExpense: number;
  diffAmount: number; // current - previous
  percentageChange: number; // (current - previous) / previous
  daysCompared: number;
};

/**
 * Calculate progress of a budget for a category against actual spent amount.
 */
export function calculateBudgetProgress(
  categoryId: string,
  limitAmount: number,
  spentAmount: number
): BudgetProgress {
  const safeLimit = Math.max(0, Math.round(limitAmount));
  const safeSpent = Math.max(0, Math.round(spentAmount));
  const remaining = safeLimit - safeSpent;
  const rate = safeLimit > 0 ? Math.round((safeSpent / safeLimit) * 1000) / 1000 : 0;

  return {
    categoryId,
    limitAmount: safeLimit,
    spentAmount: safeSpent,
    remainingAmount: remaining,
    utilizationRate: rate,
    isOverBudget: safeSpent > safeLimit,
  };
}

/**
 * Compare spending between two months for equivalent date intervals (e.g. day 1 to day N).
 * Strictly follows AGENTS.md rule: "Compare equivalent date ranges when the current month is incomplete."
 */
export function compareEquivalentPeriods(
  currentMonth: string, // YYYY-MM
  previousMonth: string, // YYYY-MM
  allTransactions: Transaction[],
  asOfDay?: number
): MonthOverMonthComparison {
  const todayDay = asOfDay || new Date().getDate();

  let currentExpense = 0;
  let previousExpense = 0;

  for (const t of allTransactions) {
    if (t.deletedAt || t.type !== 'expense') {
      continue;
    }

    const [tYearMonth, tDayStr] = [t.transactionDate.substring(0, 7), t.transactionDate.substring(8, 10)];
    const tDay = parseInt(tDayStr, 10);

    // Only compare transactions up to todayDay
    if (tDay <= todayDay) {
      if (tYearMonth === currentMonth) {
        currentExpense += t.amount;
      } else if (tYearMonth === previousMonth) {
        previousExpense += t.amount;
      }
    }
  }

  const diffAmount = currentExpense - previousExpense;
  const percentageChange = previousExpense > 0
    ? Math.round((diffAmount / previousExpense) * 1000) / 1000
    : 0;

  return {
    currentPeriodExpense: currentExpense,
    previousPeriodExpense: previousExpense,
    diffAmount,
    percentageChange,
    daysCompared: todayDay,
  };
}
