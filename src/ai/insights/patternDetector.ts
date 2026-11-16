import { Transaction } from '../../domain/entities/transaction';
import { MonthlyIncome } from '../../domain/entities/income';
import { Budget } from '../../domain/entities/budget';
import { AIInsight } from '../../domain/entities/insight';
import { computeMonthlySummary } from '../../domain/services/financialMath.service';
import { calculateBudgetProgress, compareEquivalentPeriods } from '../../domain/services/budgetMath.service';
import { DEFAULT_CATEGORIES } from '../../domain/constants/categories';
import { formatVND } from '../../shared/utils/currency';

export function detectFinancialInsights(
  currentMonth: string, // YYYY-MM
  previousMonth: string, // YYYY-MM
  monthlyIncome: MonthlyIncome | null | undefined,
  budgets: Budget[],
  allTransactions: Transaction[]
): AIInsight[] {
  const insights: AIInsight[] = [];
  const summary = computeMonthlySummary(currentMonth, monthlyIncome, allTransactions);

  // 1. Budget Overrun or High Warning (>= 80% or > 100%)
  for (const b of budgets) {
    const spent = summary.categoryExpenses[b.categoryId] || 0;
    const progress = calculateBudgetProgress(b.categoryId, b.limitAmount, spent);
    const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || 'Danh mục';

    if (progress.isOverBudget) {
      insights.push({
        id: `ins_overbudget_${b.categoryId}_${currentMonth}`,
        month: currentMonth,
        kind: 'budget_tip',
        title: `Vượt hạn mức chi tiêu: ${catName}`,
        explanation: `Bạn đã chi ${formatVND(spent)} cho ${catName}, vượt ${formatVND(Math.abs(progress.remainingAmount))} so với hạn mức ${formatVND(b.limitAmount)} đề ra.`,
        evidence: [
          {
            metric: 'Chi tiêu thực tế',
            value: formatVND(spent),
            comparison: `Hạn mức: ${formatVND(b.limitAmount)}`,
            period: currentMonth,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    } else if (progress.utilizationRate >= 0.8) {
      insights.push({
        id: `ins_warnbudget_${b.categoryId}_${currentMonth}`,
        month: currentMonth,
        kind: 'budget_tip',
        title: `Cảnh báo ngân sách: ${catName}`,
        explanation: `Bạn đã sử dụng ${(progress.utilizationRate * 100).toFixed(0)}% ngân sách ${catName}. Còn lại ${formatVND(progress.remainingAmount)} cho thời gian còn lại của tháng.`,
        evidence: [
          {
            metric: 'Tỷ lệ sử dụng',
            value: `${(progress.utilizationRate * 100).toFixed(0)}%`,
            comparison: `Còn lại: ${formatVND(progress.remainingAmount)}`,
            period: currentMonth,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    }
  }

  // 2. Savings Rate Achievement
  if (summary.totalIncome > 0) {
    if (summary.savingsRate >= 0.2) {
      insights.push({
        id: `ins_savings_${currentMonth}`,
        month: currentMonth,
        kind: 'saving_tip',
        title: 'Tỷ lệ tiết kiệm ấn tượng',
        explanation: `Dòng tiền tháng ${currentMonth} của bạn đang giữ được ${(summary.savingsRate * 100).toFixed(0)}% thu nhập (dư ước tính ${formatVND(summary.estimatedCashFlow)}).`,
        evidence: [
          {
            metric: 'Tỷ lệ tiết kiệm',
            value: `${(summary.savingsRate * 100).toFixed(0)}%`,
            comparison: `Số dư ước tính: ${formatVND(summary.estimatedCashFlow)}`,
            period: currentMonth,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    } else if (summary.estimatedCashFlow < 0) {
      insights.push({
        id: `ins_deficit_${currentMonth}`,
        month: currentMonth,
        kind: 'anomaly',
        title: 'Cảnh báo thâm hụt dòng tiền',
        explanation: `Tổng chi tiêu tháng này (${formatVND(summary.totalExpense)}) đã vượt quá thu nhập ghi nhận (${formatVND(summary.totalIncome)}).`,
        evidence: [
          {
            metric: 'Chênh lệch dòng tiền',
            value: formatVND(summary.estimatedCashFlow),
            comparison: `Thu: ${formatVND(summary.totalIncome)} vs Chi: ${formatVND(summary.totalExpense)}`,
            period: currentMonth,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    }
  }

  // 3. Month-over-month trend for equivalent period
  const mom = compareEquivalentPeriods(currentMonth, previousMonth, allTransactions);
  if (mom.previousPeriodExpense > 0 && Math.abs(mom.percentageChange) >= 0.15) {
    const isHigher = mom.percentageChange > 0;
    insights.push({
      id: `ins_mom_${currentMonth}`,
      month: currentMonth,
      kind: 'trend',
      title: isHigher ? 'Chi tiêu tăng so với tháng trước' : 'Chi tiêu giảm tích cực',
      explanation: isHigher
        ? `Trong cùng kỳ ${mom.daysCompared} ngày đầu tháng, bạn đã chi nhiều hơn ${(mom.percentageChange * 100).toFixed(0)}% so với tháng ${previousMonth} (+${formatVND(mom.diffAmount)}).`
        : `Trong cùng kỳ ${mom.daysCompared} ngày đầu tháng, bạn đã tiết kiệm được ${Math.abs(Math.round(mom.percentageChange * 100))}% so với tháng ${previousMonth} (${formatVND(mom.diffAmount)}).`,
      evidence: [
        {
          metric: 'Chi cùng kỳ',
          value: formatVND(mom.currentPeriodExpense),
          comparison: `Tháng trước: ${formatVND(mom.previousPeriodExpense)}`,
          period: `1 - ${mom.daysCompared} ngày đầu`,
        },
      ],
      generatedAt: new Date().toISOString(),
    });
  }

  return insights;
}
