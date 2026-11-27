import { Transaction } from '../../domain/entities/transaction';
import { MonthlyIncome } from '../../domain/entities/income';
import { Budget } from '../../domain/entities/budget';
import { AIInsight } from '../../domain/entities/insight';
import {
  computeMonthlySummary,
  computeCashFlowForecast,
  analyzeSpendingPatterns,
} from '../../domain/services/financialMath.service';
import { calculateBudgetProgress, compareEquivalentPeriods } from '../../domain/services/budgetMath.service';
import { DEFAULT_CATEGORIES } from '../../domain/constants/categories';
import { formatVND } from '../../shared/utils/currency';

export function detectFinancialInsights(
  currentMonth: string, // YYYY-MM
  previousMonth: string, // YYYY-MM
  monthlyIncome: MonthlyIncome | null | undefined,
  budgets: Budget[],
  allTransactions: Transaction[],
  referenceDate: Date = new Date()
): AIInsight[] {
  const insights: AIInsight[] = [];
  const summary = computeMonthlySummary(currentMonth, monthlyIncome, allTransactions);
  const forecast = computeCashFlowForecast(currentMonth, summary, referenceDate);
  const patterns = analyzeSpendingPatterns(currentMonth, summary, allTransactions);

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

  // 2. Savings Rate Achievement & Cash-Flow Deficit
  if (summary.totalIncome > 0) {
    if (summary.savingsRate >= 0.2) {
      insights.push({
        id: `ins_savings_${currentMonth}`,
        month: currentMonth,
        kind: 'saving_tip',
        title: 'Tỷ lệ tiết kiệm ấn tượng',
        explanation: `Dòng tiền tháng ${currentMonth} của bạn đang giữ được ${(summary.savingsRate * 100).toFixed(0)}% thu nhập (dư ước tính ${formatVND(summary.estimatedCashFlow)}). Hạn mức chi tiêu an toàn mỗi ngày còn lại là ${formatVND(forecast.safeToSpendPerDay)}/ngày.`,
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
        explanation: `Tổng chi tiêu tháng này (${formatVND(summary.totalExpense)}) đã vượt quá thu nhập ghi nhận (${formatVND(summary.totalIncome)}) một khoản ${formatVND(Math.abs(summary.estimatedCashFlow))}.`,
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

  // 4. Cash-Flow Burn Rate & End-of-Month Projection
  if (summary.totalExpense > 0) {
    if (summary.totalIncome > 0 && forecast.projectedMonthEndCashFlow < 0 && summary.estimatedCashFlow >= 0) {
      insights.push({
        id: `ins_forecast_burn_${currentMonth}`,
        month: currentMonth,
        kind: 'trend',
        title: 'Cảnh báo tốc độ đốt tiền (Burn Rate)',
        explanation: `Với tốc độ tiêu ${formatVND(forecast.dailyBurnRate)}/ngày trong ${forecast.elapsedDays} ngày qua, dự báo cuối tháng tổng chi sẽ chạm ${formatVND(forecast.projectedMonthEndExpense)} (vượt thu nhập ${formatVND(Math.abs(forecast.projectedMonthEndCashFlow))}). Bạn chỉ nên chi tối đa ${formatVND(forecast.safeToSpendPerDay)}/ngày trong ${forecast.remainingDays} ngày tới.`,
        evidence: [
          {
            metric: 'Dự báo chi cuối tháng',
            value: formatVND(forecast.projectedMonthEndExpense),
            comparison: `Tốc độ đốt tiền: ${formatVND(forecast.dailyBurnRate)}/ngày`,
            period: currentMonth,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    } else if (forecast.dailyBurnRate > 0) {
      insights.push({
        id: `ins_burn_velocity_${currentMonth}`,
        month: currentMonth,
        kind: 'trend',
        title: 'Tốc độ chi tiêu & Dự báo cuối tháng',
        explanation:
          summary.totalIncome > 0
            ? `Trung bình ${forecast.elapsedDays} ngày qua bạn chi ${formatVND(forecast.dailyBurnRate)}/ngày. Dự báo cuối tháng tổng chi ở mức ${formatVND(forecast.projectedMonthEndExpense)}, còn dư ${formatVND(Math.max(0, forecast.projectedMonthEndCashFlow))}. Định mức chi an toàn mỗi ngày còn lại: ${formatVND(forecast.safeToSpendPerDay)}/ngày.`
            : `Tốc độ chi tiêu bình quân trong ${forecast.elapsedDays} ngày qua là ${formatVND(forecast.dailyBurnRate)}/ngày (Dự báo cuối tháng: ${formatVND(forecast.projectedMonthEndExpense)}). Hãy cập nhật thu nhập tháng để tính hạn mức chi an toàn mỗi ngày.`,
        evidence: [
          {
            metric: 'Tốc độ chi tiêu',
            value: `${formatVND(forecast.dailyBurnRate)}/ngày`,
            comparison: `Dự báo cả tháng: ${formatVND(forecast.projectedMonthEndExpense)}`,
            period: `${forecast.elapsedDays}/${forecast.daysInMonth} ngày (${currentMonth})`,
          },
        ],
        generatedAt: new Date().toISOString(),
      });
    }
  }

  // 5. Outlier / Spike Transaction Anomaly Detection
  if (patterns.anomalies.length > 0) {
    const topAnomaly = patterns.anomalies[0];
    const catName = DEFAULT_CATEGORIES.find((c) => c.id === topAnomaly.categoryId)?.name || 'Chi tiêu';
    insights.push({
      id: `ins_anomaly_spike_${topAnomaly.transactionId}`,
      month: currentMonth,
      kind: 'anomaly',
      title: `Khoản chi đột biến: ${topAnomaly.merchantName}`,
      explanation: `Giao dịch "${topAnomaly.merchantName}" (${catName}) ngày ${topAnomaly.date} có giá trị ${formatVND(topAnomaly.amount)}, cao gấp ${topAnomaly.ratioToAverage} lần mức trung bình mỗi giao dịch trong tháng của bạn.`,
      evidence: [
        {
          metric: 'Giao dịch đột biến',
          value: formatVND(topAnomaly.amount),
          comparison: `Gấp ${topAnomaly.ratioToAverage}x trung bình`,
          period: topAnomaly.date,
        },
      ],
      generatedAt: new Date().toISOString(),
    });
  }

  // 6. Weekend vs Weekday Spending Surge
  if (patterns.isWeekendHeavy && patterns.weekendExpense > 0) {
    const weekendPct = Math.round(patterns.weekendShare * 100);
    insights.push({
      id: `ins_weekend_surge_${currentMonth}`,
      month: currentMonth,
      kind: 'trend',
      title: 'Xu hướng vung tay dịp cuối tuần',
      explanation: `${weekendPct}% tổng chi tiêu tháng này (${formatVND(patterns.weekendExpense)} qua ${patterns.weekendCount} giao dịch) tập trung vào Thứ Bảy & Chủ Nhật. Đặt hạn mức riêng cho dịp cuối tuần sẽ giúp bạn giữ dòng tiền ổn định hơn.`,
      evidence: [
        {
          metric: 'Tỷ trọng cuối tuần',
          value: `${weekendPct}% (${formatVND(patterns.weekendExpense)})`,
          comparison: `Ngày thường: ${formatVND(patterns.weekdayExpense)}`,
          period: currentMonth,
        },
      ],
      generatedAt: new Date().toISOString(),
    });
  }

  // 7. 50/30/20 Needs vs Wants & Category Concentration
  if (summary.totalExpense > 0) {
    const sortedCats = Object.entries(summary.categoryExpenses).sort((a, b) => b[1] - a[1]);
    if (sortedCats.length > 0) {
      const [topCatId, topCatAmount] = sortedCats[0];
      const topCatName = DEFAULT_CATEGORIES.find((c) => c.id === topCatId)?.name || topCatId;
      const topShare = Math.round((topCatAmount / summary.totalExpense) * 100);

      if (summary.totalIncome > 0 && patterns.wantsRatioOfIncome > 0.3) {
        const wantsPct = Math.round(patterns.wantsRatioOfIncome * 100);
        insights.push({
          id: `ins_503020_wants_${currentMonth}`,
          month: currentMonth,
          kind: 'budget_tip',
          title: 'Vượt ngưỡng 30% Mong muốn cá nhân (50/30/20)',
          explanation: `Nhóm chi tiêu mong muốn (Mua sắm, Giải trí, Khác) đang chiếm ${wantsPct}% thu nhập (${formatVND(patterns.wantsExpense)}), vượt ngưỡng khuyến nghị 30% (${formatVND(Math.round(summary.totalIncome * 0.3))}).`,
          evidence: [
            {
              metric: 'Nhóm Mong muốn (Wants)',
              value: `${wantsPct}% thu nhập`,
              comparison: `Thiết yếu (Needs): ${formatVND(patterns.needsExpense)}`,
              period: currentMonth,
            },
          ],
          generatedAt: new Date().toISOString(),
        });
      } else if (topShare >= 45) {
        insights.push({
          id: `ins_concentration_${topCatId}_${currentMonth}`,
          month: currentMonth,
          kind: 'saving_tip',
          title: `Tập trung chi tiêu cao tại: ${topCatName}`,
          explanation: `Riêng danh mục "${topCatName}" đang chiếm tới ${topShare}% tổng chi tiêu tháng (${formatVND(topCatAmount)}). Tối ưu 15% nhóm này sẽ giúp bạn giữ lại ngay ${formatVND(Math.round(topCatAmount * 0.15))}.`,
          evidence: [
            {
              metric: `Tỷ trọng ${topCatName}`,
              value: `${topShare}% (${formatVND(topCatAmount)})`,
              comparison: `Tiết kiệm 15%: +${formatVND(Math.round(topCatAmount * 0.15))}`,
              period: currentMonth,
            },
          ],
          generatedAt: new Date().toISOString(),
        });
      }
    }
  }

  return insights;
}
