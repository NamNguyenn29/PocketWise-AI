import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import {
  Card,
  Text,
  ProgressBar,
  Surface,
  Button,
  SegmentedButtons,
} from 'react-native-paper';
import {
  PieChart,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react-native';
import { useAppSelector, useAppDispatch } from '../../../app/store';
import { setSelectedMonth, fetchMonthlyIncome } from '../../income/incomeSlice';
import { useI18n } from '../../../i18n/useI18n';
import {
  computeMonthlySummary,
  computeCashFlowForecast,
  analyzeSpendingPatterns,
} from '../../../domain/services/financialMath.service';
import { compareEquivalentPeriods } from '../../../domain/services/budgetMath.service';
import {
  DEFAULT_CATEGORIES,
  getCategoryDisplayName,
  normalizeCategoryId,
} from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderPieIcon = (props: { size: number }) => (
  <PieChart size={props.size} color={colors.secondary} />
);

const renderTrendingIcon = (props: { size: number }) => (
  <TrendingUp size={props.size} color={colors.primary} />
);

const renderCalendarIcon = (props: { size: number }) => (
  <Calendar size={props.size} color={colors.primary} />
);

const renderChevronLeftIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronLeft size={size} color={color} />
);

const renderChevronRightIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronRight size={size} color={color} />
);

export const AnalyticsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);

  const [viewMode, setViewMode] = useState<'overview' | 'balance_forecast'>('overview');

  React.useEffect(() => {
    if (auth.uid) {
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const prevMonthNum = month === 1 ? 12 : month - 1;
  const prevYearNum = month === 1 ? year - 1 : year;
  const prevMonthString = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;

  const nextMonthNum = month === 12 ? 1 : month + 1;
  const nextYearNum = month === 12 ? year + 1 : year;
  const nextMonthString = `${nextYearNum}-${String(nextMonthNum).padStart(2, '0')}`;

  const handlePrevMonth = () => dispatch(setSelectedMonth(prevMonthString));
  const handleNextMonth = () => dispatch(setSelectedMonth(nextMonthString));

  const summary = computeMonthlySummary(selectedMonth, currentMonthIncome, transactions);
  const forecast = computeCashFlowForecast(selectedMonth, summary);
  const patterns = analyzeSpendingPatterns(selectedMonth, summary, transactions);
  const mom = compareEquivalentPeriods(selectedMonth, prevMonthString, transactions);

  const categoryEntries = Object.entries(summary.categoryExpenses)
    .map(([catId, spent]) => {
      const normalized = normalizeCategoryId(catId);
      const cat = DEFAULT_CATEGORIES.find((c) => c.id === normalized);
      const ratio = summary.totalExpense > 0 ? spent / summary.totalExpense : 0;
      return {
        catId,
        name: getCategoryDisplayName(catId, t.categories),
        color: cat?.colorToken || colors.primary,
        spent,
        ratio,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  const baseDenominator =
    summary.totalIncome > 0 ? summary.totalIncome : Math.max(1, summary.totalExpense);
  const needsPct = Math.round((patterns.needsExpense / baseDenominator) * 100);
  const wantsPct = Math.round((patterns.wantsExpense / baseDenominator) * 100);
  const savingsPct =
    summary.totalIncome > 0 ? Math.max(0, Math.round(summary.savingsRate * 100)) : 0;

  const isCompletedMonth = forecast.remainingDays === 0;

  return (
    <View style={styles.container}>
      <Surface style={styles.topHeader} elevation={1}>
        <View style={styles.monthNavRow}>
          <Button mode="text" compact onPress={handlePrevMonth} icon={renderChevronLeftIcon}>
            {prevMonthString}
          </Button>
          <View style={styles.monthCenter}>
            <Text variant="titleSmall" style={styles.monthNavTitle}>
              Tháng {selectedMonth}
            </Text>
            <Text variant="labelSmall" style={styles.subtext}>
              {summary.transactionCount} {language === 'vi' ? 'giao dịch' : 'transactions'}
            </Text>
          </View>
          <Button
            mode="text"
            compact
            onPress={handleNextMonth}
            contentStyle={styles.reverseBtnContent}
            icon={renderChevronRightIcon}
          >
            {nextMonthString}
          </Button>
        </View>

        <SegmentedButtons
          value={viewMode}
          onValueChange={(val) => setViewMode(val as 'overview' | 'balance_forecast')}
          density="small"
          buttons={[
            {
              value: 'overview',
              label: language === 'vi' ? 'Tổng quan & Danh mục' : 'Overview & Categories',
            },
            {
              value: 'balance_forecast',
              label: language === 'vi' ? 'Cân đối & Dự báo' : 'Balance & Forecast',
            },
          ]}
        />
      </Surface>

      <ScrollView contentContainerStyle={styles.content}>
        {viewMode === 'overview' ? (
          <>
            <View style={styles.bentoGrid}>
              <Surface style={styles.bentoTile} elevation={1}>
                <Text variant="labelSmall" style={styles.subtext}>
                  Tổng chi tiêu
                </Text>
                <Text variant="titleMedium" style={styles.expenseValue}>
                  {formatVND(summary.totalExpense)}
                </Text>
                <Text variant="labelSmall" style={styles.tileHint}>
                  TB: {formatVND(forecast.dailyBurnRate)}/ngày
                </Text>
              </Surface>

              <Surface style={styles.bentoTile} elevation={1}>
                <Text variant="labelSmall" style={styles.subtext}>
                  Tổng thu nhập
                </Text>
                <Text variant="titleMedium" style={styles.incomeValue}>
                  {formatVND(summary.totalIncome)}
                </Text>
                <Text variant="labelSmall" style={styles.tileHint}>
                  Tích lũy: {savingsPct}%
                </Text>
              </Surface>

              <Surface style={styles.bentoTile} elevation={1}>
                <Text variant="labelSmall" style={styles.subtext}>
                  Dòng tiền còn lại
                </Text>
                <Text
                  variant="titleMedium"
                  style={[
                    styles.cashFlowValue,
                    summary.estimatedCashFlow >= 0 ? styles.incomeValue : styles.expenseValue,
                  ]}
                >
                  {formatVND(summary.estimatedCashFlow)}
                </Text>
                <Text variant="labelSmall" style={styles.tileHint}>
                  {isCompletedMonth
                    ? `Số dư cuối kỳ (${forecast.daysInMonth} ngày)`
                    : `An toàn: ${formatVND(forecast.safeToSpendPerDay)}/ngày`}
                </Text>
              </Surface>

              <Surface style={styles.bentoTile} elevation={1}>
                <Text variant="labelSmall" style={styles.subtext}>
                  So với {prevMonthString}
                </Text>
                {mom.previousPeriodExpense === 0 ? (
                  <>
                    <Text variant="titleSmall" style={styles.neutralValue}>
                      Chưa có kỳ trước
                    </Text>
                    <Text variant="labelSmall" style={styles.tileHint}>
                      Cùng kỳ {mom.daysCompared} ngày
                    </Text>
                  </>
                ) : (
                  <>
                    <View style={styles.momBadgeRow}>
                      {mom.diffAmount >= 0 ? (
                        <ArrowUpRight size={16} color={colors.error} />
                      ) : (
                        <ArrowDownRight size={16} color={colors.primary} />
                      )}
                      <Text
                        variant="titleSmall"
                        style={mom.diffAmount >= 0 ? styles.expenseValue : styles.incomeValue}
                      >
                        {mom.diffAmount >= 0 ? '+' : ''}
                        {(mom.percentageChange * 100).toFixed(0)}%
                      </Text>
                    </View>
                    <Text variant="labelSmall" style={styles.tileHint}>
                      {mom.diffAmount >= 0 ? 'Tăng' : 'Giảm'} {formatVND(Math.abs(mom.diffAmount))}
                    </Text>
                  </>
                )}
              </Surface>
            </View>

            <Card style={styles.card} mode="outlined">
              <Card.Title
                title="Phân bổ chi tiêu theo danh mục"
                subtitle={
                  categoryEntries.length > 0
                    ? `${categoryEntries.length} nhóm danh mục phát sinh`
                    : undefined
                }
                left={renderPieIcon}
              />
              <Card.Content>
                {categoryEntries.length === 0 ? (
                  <View style={styles.emptyCategories}>
                    <PieChart size={42} color={colors.outline} />
                    <Text variant="bodyMedium" style={styles.subtext}>
                      Chưa có giao dịch chi tiêu nào trong tháng {selectedMonth}.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.catList}>
                    {categoryEntries.map((item) => (
                      <View key={item.catId} style={styles.catItem}>
                        <View style={styles.catItemHeader}>
                          <Text variant="titleSmall" style={styles.catName}>
                            {item.name}
                          </Text>
                          <Text variant="labelMedium" style={styles.catAmount}>
                            {formatVND(item.spent)} ({(item.ratio * 100).toFixed(0)}%)
                          </Text>
                        </View>
                        <ProgressBar
                          progress={item.ratio}
                          color={item.color}
                          style={styles.progressBar}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </Card.Content>
            </Card>
          </>
        ) : (
          <>
            <Card style={styles.card} mode="outlined">
              <Card.Title
                title="Cân đối Chi tiêu 50 / 30 / 20"
                subtitle={
                  summary.totalIncome > 0
                    ? `Theo tổng thu nhập ${formatVND(summary.totalIncome)}`
                    : 'Hãy nhập thu nhập tháng để tính tỷ lệ chuẩn'
                }
                left={renderTrendingIcon}
              />
              <Card.Content style={styles.ruleList}>
                <View style={styles.ruleItem}>
                  <View style={styles.catItemHeader}>
                    <Text variant="bodySmall" style={styles.catName}>
                      Thiết yếu (Chuẩn ≤ 50%)
                    </Text>
                    <Text variant="labelSmall" style={styles.catAmount}>
                      {formatVND(patterns.needsExpense)} ({needsPct}%)
                    </Text>
                  </View>
                  <ProgressBar
                    progress={Math.min(1, needsPct / 50)}
                    color={needsPct > 50 ? colors.error : colors.primary}
                    style={styles.progressBar}
                  />
                </View>

                <View style={styles.ruleItem}>
                  <View style={styles.catItemHeader}>
                    <Text variant="bodySmall" style={styles.catName}>
                      Mong muốn cá nhân (Chuẩn ≤ 30%)
                    </Text>
                    <Text variant="labelSmall" style={styles.catAmount}>
                      {formatVND(patterns.wantsExpense)} ({wantsPct}%)
                    </Text>
                  </View>
                  <ProgressBar
                    progress={Math.min(1, wantsPct / 30)}
                    color={wantsPct > 30 ? colors.warning : colors.secondary}
                    style={styles.progressBar}
                  />
                </View>

                <View style={styles.ruleItem}>
                  <View style={styles.catItemHeader}>
                    <Text variant="bodySmall" style={styles.catName}>
                      Tích lũy & Dự phòng (Mục tiêu ≥ 20%)
                    </Text>
                    <Text variant="labelSmall" style={styles.catAmount}>
                      {formatVND(Math.max(0, summary.estimatedCashFlow))} ({savingsPct}%)
                    </Text>
                  </View>
                  <ProgressBar
                    progress={Math.min(1, savingsPct / 20)}
                    color={savingsPct >= 20 ? colors.primary : colors.tertiary}
                    style={styles.progressBar}
                  />
                </View>
              </Card.Content>
            </Card>

            <Card style={styles.card} mode="outlined">
              <Card.Title
                title={isCompletedMonth ? 'Tổng kết Nhịp Chi tiêu' : 'Dự báo & Hạn mức Mỗi ngày'}
                subtitle={
                  isCompletedMonth
                    ? `Đã kết thúc chu kỳ ${forecast.daysInMonth} ngày`
                    : `Đã qua ${forecast.elapsedDays}/${forecast.daysInMonth} ngày (còn ${forecast.remainingDays} ngày)`
                }
                left={renderCalendarIcon}
              />
              <Card.Content style={styles.forecastContent}>
                <Surface style={styles.highlightStrip} elevation={0}>
                  <View>
                    <Text variant="labelSmall" style={styles.highlightLabel}>
                      {isCompletedMonth
                        ? 'Chi tiêu bình quân mỗi ngày'
                        : `Định mức chi an toàn (${forecast.remainingDays} ngày tới)`}
                    </Text>
                    <Text variant="titleMedium" style={styles.highlightValue}>
                      {isCompletedMonth
                        ? `${formatVND(forecast.dailyBurnRate)} / ngày`
                        : `${formatVND(forecast.safeToSpendPerDay)} / ngày`}
                    </Text>
                  </View>
                  <View style={styles.incomeCol}>
                    <Text variant="labelSmall" style={styles.highlightLabel}>
                      {isCompletedMonth ? 'Tỷ lệ giữ lại' : 'Tốc độ chi hiện tại'}
                    </Text>
                    <Text variant="titleSmall" style={styles.highlightSubValue}>
                      {isCompletedMonth
                        ? `${savingsPct}% thu nhập`
                        : `${formatVND(forecast.dailyBurnRate)} / ngày`}
                    </Text>
                  </View>
                </Surface>

                <View style={styles.metricRow}>
                  <View>
                    <Text variant="labelSmall" style={styles.subtext}>
                      {isCompletedMonth ? 'Tổng chi trong tháng' : 'Dự báo tổng chi cuối tháng'}
                    </Text>
                    <Text
                      variant="titleMedium"
                      style={
                        summary.totalIncome > 0 && forecast.projectedMonthEndCashFlow < 0
                          ? styles.expenseValue
                          : styles.boldText
                      }
                    >
                      {formatVND(forecast.projectedMonthEndExpense)}
                    </Text>
                  </View>
                  <View style={styles.incomeCol}>
                    <Text variant="labelSmall" style={styles.subtext}>
                      {isCompletedMonth ? 'Số dư tích lũy cuối kỳ' : 'Dự báo số dư cuối tháng'}
                    </Text>
                    <Text
                      variant="titleMedium"
                      style={
                        forecast.projectedMonthEndCashFlow < 0
                          ? styles.expenseValue
                          : styles.incomeValue
                      }
                    >
                      {formatVND(forecast.projectedMonthEndCashFlow)}
                    </Text>
                  </View>
                </View>

                <View style={styles.habitPillsRow}>
                  <Surface style={styles.habitTile} elevation={0}>
                    <Text variant="labelSmall" style={styles.subtext}>
                      Ngày thường (T2 - T6)
                    </Text>
                    <Text variant="labelLarge" style={styles.catName}>
                      {formatVND(patterns.weekdayExpense)}
                    </Text>
                  </Surface>
                  <Surface style={styles.habitTile} elevation={0}>
                    <Text variant="labelSmall" style={styles.subtext}>
                      Cuối tuần ({Math.round(patterns.weekendShare * 100)}%)
                    </Text>
                    <Text variant="labelLarge" style={styles.catName}>
                      {formatVND(patterns.weekendExpense)}
                    </Text>
                  </Surface>
                </View>
              </Card.Content>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reverseBtnContent: {
    flexDirection: 'row-reverse',
  },
  monthCenter: {
    alignItems: 'center',
  },
  monthNavTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  bentoTile: {
    width: '48.2%',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  expenseValue: {
    fontWeight: '700',
    color: colors.error,
  },
  incomeValue: {
    fontWeight: '700',
    color: colors.primary,
  },
  cashFlowValue: {
    fontWeight: '700',
  },
  neutralValue: {
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  tileHint: {
    color: colors.onSurfaceVariant,
    fontSize: 11,
  },
  momBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  incomeCol: {
    alignItems: 'flex-end',
  },
  subtext: {
    color: colors.onSurfaceVariant,
  },
  boldText: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  emptyCategories: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  catList: {
    gap: spacing.md,
  },
  catItem: {
    gap: 4,
  },
  catItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catName: {
    color: colors.onSurface,
    fontWeight: '600',
  },
  catAmount: {
    color: colors.onSurfaceVariant,
  },
  progressBar: {
    height: 7,
    borderRadius: borderRadius.full,
    backgroundColor: colors.outlineVariant,
  },
  ruleList: {
    gap: spacing.md,
  },
  ruleItem: {
    gap: 6,
  },
  forecastContent: {
    gap: spacing.md,
  },
  highlightStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryContainer,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  highlightLabel: {
    color: colors.onPrimaryContainer,
  },
  highlightValue: {
    fontWeight: '700',
    color: colors.primary,
  },
  highlightSubValue: {
    fontWeight: '700',
    color: colors.onPrimaryContainer,
  },
  habitPillsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  habitTile: {
    flex: 1,
    backgroundColor: colors.surfaceVariant,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: 2,
  },
});
