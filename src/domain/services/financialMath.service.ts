import { Transaction } from '../entities/transaction';
import { MonthlyIncome } from '../entities/income';

export type MonthlyFinancialSummary = {
  month: string; // YYYY-MM
  totalIncome: number; // integer VND
  totalExpense: number; // integer VND
  estimatedCashFlow: number; // income - expense
  savingsRate: number; // 0..1 (fraction), or 0 if income <= 0
  categoryExpenses: Record<string, number>;
  transactionCount: number;
};

/**
 * Filter transactions for active (non-deleted) records within a target month (YYYY-MM).
 */
export function filterTransactionsByMonth(
  transactions: Transaction[],
  targetMonth: string
): Transaction[] {
  return transactions.filter((t) => {
    if (t.deletedAt) {
      return false;
    }
    return t.transactionDate.startsWith(targetMonth);
  });
}

/**
 * Calculate total confirmed expenses for a given list of active transactions.
 */
export function calculateTotalExpenses(transactions: Transaction[]): number {
  return transactions.reduce((acc, t) => {
    if (t.deletedAt || t.type !== 'expense') {
      return acc;
    }
    const safeAmount = Number.isFinite(t.amount) && t.amount > 0 ? Math.round(t.amount) : 0;
    return acc + safeAmount;
  }, 0);
}

/**
 * Calculate total income from MonthlyIncome entity plus any manual income transactions.
 */
export function calculateTotalIncome(
  monthlyIncome: MonthlyIncome | null | undefined,
  incomeTransactions: Transaction[]
): number {
  let baseIncome = 0;
  if (monthlyIncome) {
    const main = Number.isFinite(monthlyIncome.amount) && monthlyIncome.amount > 0
      ? Math.round(monthlyIncome.amount)
      : 0;
    const other = Number.isFinite(monthlyIncome.otherIncome) && (monthlyIncome.otherIncome ?? 0) > 0
      ? Math.round(monthlyIncome.otherIncome!)
      : 0;
    baseIncome = main + other;
  }

  const transactionIncome = incomeTransactions.reduce((acc, t) => {
    if (t.deletedAt || t.type !== 'income') {
      return acc;
    }
    const safeAmount = Number.isFinite(t.amount) && t.amount > 0 ? Math.round(t.amount) : 0;
    return acc + safeAmount;
  }, 0);

  return baseIncome + transactionIncome;
}

/**
 * Calculate category expense breakdown for active expense transactions.
 */
export function calculateCategoryExpenses(
  transactions: Transaction[]
): Record<string, number> {
  const breakdown: Record<string, number> = {};

  for (const t of transactions) {
    if (t.deletedAt || t.type !== 'expense') {
      continue;
    }
    const amount = Number.isFinite(t.amount) && t.amount > 0 ? Math.round(t.amount) : 0;
    breakdown[t.categoryId] = (breakdown[t.categoryId] || 0) + amount;
  }

  return breakdown;
}

/**
 * Deterministic calculation of full monthly financial summary.
 */
export function computeMonthlySummary(
  month: string, // YYYY-MM
  monthlyIncome: MonthlyIncome | null | undefined,
  allTransactions: Transaction[]
): MonthlyFinancialSummary {
  const monthTransactions = filterTransactionsByMonth(allTransactions, month);
  const totalExpense = calculateTotalExpenses(monthTransactions);

  const incomeTx = monthTransactions.filter((t) => t.type === 'income');
  const totalIncome = calculateTotalIncome(monthlyIncome, incomeTx);

  const estimatedCashFlow = totalIncome - totalExpense;

  const savingsRate = totalIncome > 0 && estimatedCashFlow > 0
    ? Math.round((estimatedCashFlow / totalIncome) * 1000) / 1000 // rounded to 3 decimals, e.g. 0.425
    : 0;

  const categoryExpenses = calculateCategoryExpenses(monthTransactions);

  return {
    month,
    totalIncome,
    totalExpense,
    estimatedCashFlow,
    savingsRate,
    categoryExpenses,
    transactionCount: monthTransactions.length,
  };
}
