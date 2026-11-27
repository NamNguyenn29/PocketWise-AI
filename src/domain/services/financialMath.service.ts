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

export type CashFlowForecast = {
  month: string;
  daysInMonth: number;
  elapsedDays: number;
  remainingDays: number;
  dailyBurnRate: number; // integer VND per elapsed day
  projectedMonthEndExpense: number; // integer VND
  projectedMonthEndCashFlow: number; // integer VND (totalIncome - projectedMonthEndExpense)
  safeToSpendPerDay: number; // integer VND per remaining day
  runwayDays: number | null; // estimated days left before income is exhausted at current burn rate
};

export type SpendingAnomaly = {
  transactionId: string;
  merchantName: string;
  amount: number; // integer VND
  categoryId: string;
  date: string;
  ratioToAverage: number; // e.g. 2.4 means 2.4x average expense
};

export type SpendingPatternAnalysis = {
  month: string;
  weekdayExpense: number; // integer VND (Mon - Fri)
  weekendExpense: number; // integer VND (Sat - Sun)
  weekdayCount: number;
  weekendCount: number;
  weekendShare: number; // 0..1 of totalExpense
  isWeekendHeavy: boolean;
  needsExpense: number; // integer VND (50% target bucket)
  wantsExpense: number; // integer VND (30% target bucket)
  needsRatioOfIncome: number; // 0..N
  wantsRatioOfIncome: number; // 0..N
  anomalies: SpendingAnomaly[];
};

const NEEDS_CATEGORIES = new Set([
  'cat_food',
  'cat_transport',
  'cat_bills',
  'cat_housing', // Legacy alias for Bills & Housing
  'cat_health',
  'cat_education',
]);

/**
 * Get exact number of calendar days in a given YYYY-MM month string.
 */
export function getDaysInMonth(month: string): number {
  const parts = month.split('-');
  if (parts.length < 2) return 30;
  const year = parseInt(parts[0], 10);
  const monthNum = parseInt(parts[1], 10);
  if (!Number.isFinite(year) || !Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) {
    return 30;
  }
  return new Date(year, monthNum, 0).getDate();
}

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

/**
 * Deterministic cash-flow forecasting: Burn rate, Projected End-of-Month Spend,
 * Daily Safe-to-Spend allowance, and Cash-Flow Runway.
 * All money figures are exact integer VND.
 */
export function computeCashFlowForecast(
  month: string,
  summary: MonthlyFinancialSummary,
  referenceDate: Date = new Date()
): CashFlowForecast {
  const daysInMonth = getDaysInMonth(month);
  const refYearMonth = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;

  let elapsedDays = daysInMonth;
  if (month === refYearMonth) {
    elapsedDays = Math.min(Math.max(1, referenceDate.getDate()), daysInMonth);
  } else if (month > refYearMonth) {
    elapsedDays = 1;
  }

  const remainingDays = Math.max(0, daysInMonth - elapsedDays);
  const dailyBurnRate = elapsedDays > 0 ? Math.round(summary.totalExpense / elapsedDays) : 0;

  const isCurrentIncompleteMonth = month === refYearMonth && remainingDays > 0;
  const projectedMonthEndExpense = isCurrentIncompleteMonth
    ? summary.totalExpense + dailyBurnRate * remainingDays
    : summary.totalExpense;

  const projectedMonthEndCashFlow = summary.totalIncome - projectedMonthEndExpense;

  let safeToSpendPerDay = 0;
  if (summary.totalIncome > summary.totalExpense) {
    const remainingCash = summary.totalIncome - summary.totalExpense;
    safeToSpendPerDay = remainingDays > 0 ? Math.round(remainingCash / remainingDays) : remainingCash;
  }

  let runwayDays: number | null = null;
  if (summary.totalIncome > 0 && dailyBurnRate > 0) {
    if (summary.totalExpense >= summary.totalIncome) {
      runwayDays = 0;
    } else {
      runwayDays = Math.floor((summary.totalIncome - summary.totalExpense) / dailyBurnRate);
    }
  }

  return {
    month,
    daysInMonth,
    elapsedDays,
    remainingDays,
    dailyBurnRate,
    projectedMonthEndExpense,
    projectedMonthEndCashFlow,
    safeToSpendPerDay,
    runwayDays,
  };
}

/**
 * Analyze behavioral spending patterns: Weekday vs Weekend distribution,
 * 50/30/20 Needs vs Wants buckets, and statistical outlier/spike anomalies.
 */
export function analyzeSpendingPatterns(
  month: string,
  summary: MonthlyFinancialSummary,
  allTransactions: Transaction[]
): SpendingPatternAnalysis {
  const monthExpenses = filterTransactionsByMonth(allTransactions, month).filter(
    (t) => t.type === 'expense' && Number.isFinite(t.amount) && t.amount > 0
  );

  let weekdayExpense = 0;
  let weekendExpense = 0;
  let weekdayCount = 0;
  let weekendCount = 0;
  let needsExpense = 0;
  let wantsExpense = 0;

  for (const t of monthExpenses) {
    const amt = Math.round(t.amount);

    // Parse YYYY-MM-DD local date safely without UTC timezone shift
    const parts = t.transactionDate.split('-');
    if (parts.length >= 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2].substring(0, 2), 10);
      const dayOfWeek = new Date(y, m, d).getDay(); // 0 = Sun, 6 = Sat
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        weekendExpense += amt;
        weekendCount += 1;
      } else {
        weekdayExpense += amt;
        weekdayCount += 1;
      }
    } else {
      weekdayExpense += amt;
      weekdayCount += 1;
    }

    if (NEEDS_CATEGORIES.has(t.categoryId)) {
      needsExpense += amt;
    } else {
      wantsExpense += amt;
    }
  }

  const weekendShare = summary.totalExpense > 0
    ? Math.round((weekendExpense / summary.totalExpense) * 1000) / 1000
    : 0;

  // Weekend represents ~28.5% of calendar days (2/7); spending >= 42% on weekends is weekend-heavy
  const isWeekendHeavy = monthExpenses.length >= 2 && weekendShare >= 0.42;

  const needsRatioOfIncome = summary.totalIncome > 0
    ? Math.round((needsExpense / summary.totalIncome) * 1000) / 1000
    : 0;
  const wantsRatioOfIncome = summary.totalIncome > 0
    ? Math.round((wantsExpense / summary.totalIncome) * 1000) / 1000
    : 0;

  const anomalies: SpendingAnomaly[] = [];
  if (monthExpenses.length >= 2) {
    const avgTxAmount = summary.totalExpense / monthExpenses.length;
    for (const t of monthExpenses) {
      const amt = Math.round(t.amount);
      if (amt >= 150000 && avgTxAmount > 0 && amt >= avgTxAmount * 1.75) {
        anomalies.push({
          transactionId: t.id,
          merchantName: t.merchantName || 'Khoản chi lớn',
          amount: amt,
          categoryId: t.categoryId,
          date: t.transactionDate,
          ratioToAverage: Math.round((amt / avgTxAmount) * 10) / 10,
        });
      }
    }
    anomalies.sort((a, b) => b.amount - a.amount);
  }

  return {
    month,
    weekdayExpense,
    weekendExpense,
    weekdayCount,
    weekendCount,
    weekendShare,
    isWeekendHeavy,
    needsExpense,
    wantsExpense,
    needsRatioOfIncome,
    wantsRatioOfIncome,
    anomalies,
  };
}
