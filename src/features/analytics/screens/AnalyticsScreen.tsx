import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, ProgressBar, Surface, Button, Chip } from 'react-native-paper';
import {
  PieChart,
  TrendingUp,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Award,
  Lightbulb,
} from 'lucide-react-native';
import { useAppSelector, useAppDispatch } from '../../../app/store';
import { setSelectedMonth, fetchMonthlyIncome } from '../../income/incomeSlice';
import { useI18n } from '../../../i18n/useI18n';
import { computeMonthlySummary } from '../../../domain/services/financialMath.service';
import { compareEquivalentPeriods } from '../../../domain/services/budgetMath.service';
import { FinancialAiEngine } from '../../../ai/assistant/financialAiEngine';
import { DEFAULT_CATEGORIES } from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderTrendingIcon = (props: { size: number }) => (
  <TrendingUp size={props.size} color={colors.primary} />
);

const renderPieIcon = (props: { size: number }) => (
  <PieChart size={props.size} color={colors.secondary} />
);

const renderCalendarIcon = (props: { size: number }) => (
  <Calendar size={props.size} color={colors.primary} />
);

export const AnalyticsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);
  const budgets = useAppSelector((state) => state.budgets.items);

  // Fetch monthly income whenever selectedMonth or user changes
  React.useEffect(() => {
    if (auth.uid) {
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  // Compute previous and next months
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

  // Available months with data
  const availableMonths = Array.from(
    new Set(
      transactions
        .filter((t) => !t.deletedAt)
        .map((t) => t.transactionDate.substring(0, 7))
    )
  ).sort().reverse();

  const summary = computeMonthlySummary(selectedMonth, currentMonthIncome, transactions);
  const mom = compareEquivalentPeriods(selectedMonth, prevMonthString, transactions);

  const healthAi = FinancialAiEngine.processQuery(
    'điểm sức khỏe',
    selectedMonth,
    currentMonthIncome,
    budgets,
    transactions,
    language
  );

  const adviceAi = FinancialAiEngine.processQuery(
    'gợi ý tiết kiệm',
    selectedMonth,
    currentMonthIncome,
    budgets,
    transactions,
    language
  );

  const categoryEntries = Object.entries(summary.categoryExpenses)
    .map(([catId, spent]) => {
      const cat = DEFAULT_CATEGORIES.find((c) => c.id === catId);
      const ratio = summary.totalExpense > 0 ? spent / summary.totalExpense : 0;
      return {
        catId,
        name: t.categories[catId as keyof typeof t.categories] || cat?.name || 'Khác',
        color: cat?.colorToken || colors.primary,
        spent,
        ratio,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Month Navigator */}
      <Surface style={styles.monthNav} elevation={1}>
        <Button mode="text" compact onPress={handlePrevMonth} icon={({ size, color }) => <ChevronLeft size={size} color={color} />}>
          {prevMonthString}
        </Button>
        <Text variant="titleMedium" style={styles.monthNavTitle}>
          Tháng {selectedMonth}
        </Text>
        <Button mode="text" compact onPress={handleNextMonth} contentStyle={{ flexDirection: 'row-reverse' }} icon={({ size, color }) => <ChevronRight size={size} color={color} />}>
          {nextMonthString}
        </Button>
      </Surface>

      {/* Available Months Quick Selector */}
      {availableMonths.length > 0 && (
        <View style={styles.monthsPillRow}>
          <Text variant="bodySmall" style={styles.monthsPillLabel}>
            {language === 'vi' ? 'Tháng có giao dịch:' : 'Months with data:'}
          </Text>
          <View style={styles.monthsPillList}>
            {availableMonths.map((m) => (
              <Chip
                key={m}
                selected={m === selectedMonth}
                onPress={() => dispatch(setSelectedMonth(m))}
                style={[styles.monthChip, m === selectedMonth ? styles.monthChipActive : undefined]}
              >
                {m}
              </Chip>
            ))}
          </View>
        </View>
      )}

      {/* Month Overview */}
      <Card style={styles.card} mode="elevated">
        <Card.Title
          title={`${language === 'vi' ? 'Phân tích tháng ' : 'Analytics for '}${selectedMonth}`}
          subtitle={`${summary.transactionCount} ${language === 'vi' ? 'giao dịch ghi nhận' : 'transactions recorded'}`}
          left={renderTrendingIcon}
        />
        <Card.Content>
          <View style={styles.metricRow}>
            <View>
              <Text variant="labelMedium" style={styles.subtext}>
                Tổng chi tiêu
              </Text>
              <Text variant="headlineMedium" style={styles.totalExpense}>
                {formatVND(summary.totalExpense)}
              </Text>
            </View>
            <View style={styles.incomeCol}>
              <Text variant="labelMedium" style={styles.subtext}>
                Tổng thu nhập
              </Text>
              <Text variant="titleLarge" style={styles.totalIncome}>
                {formatVND(summary.totalIncome)}
              </Text>
            </View>
          </View>

          <View style={styles.savingsBox}>
            <Text variant="bodySmall" style={styles.savingsLabel}>
              Tỷ lệ tiết kiệm dòng tiền:
            </Text>
            <Text variant="titleMedium" style={styles.savingsRate}>
              {(summary.savingsRate * 100).toFixed(0)}%
            </Text>
          </View>
        </Card.Content>
      </Card>

      {/* Month-over-Month Comparison Card */}
      <Card style={styles.card} mode="outlined">
        <Card.Title
          title="So sánh cùng kỳ (MoM)"
          subtitle={`So với ${prevMonthString} (cùng kỳ ${mom.daysCompared} ngày đầu)`}
          left={renderCalendarIcon}
        />
        <Card.Content>
          {mom.previousPeriodExpense === 0 ? (
            <Text variant="bodyMedium" style={styles.subtext}>
              Chưa có đủ số liệu của tháng {prevMonthString} để so sánh cùng kỳ.
            </Text>
          ) : (
            <View style={styles.momRow}>
              <View style={styles.momIconBox}>
                {mom.diffAmount >= 0 ? (
                  <ArrowUpRight size={24} color={colors.error} />
                ) : (
                  <ArrowDownRight size={24} color={colors.primary} />
                )}
              </View>
              <View>
                <Text variant="titleMedium" style={styles.momText}>
                  {mom.diffAmount >= 0 ? '+' : ''}
                  {formatVND(mom.diffAmount)} ({(mom.percentageChange * 100).toFixed(0)}%)
                </Text>
                <Text variant="bodySmall" style={styles.subtext}>
                  {mom.diffAmount >= 0
                    ? 'Chi tiêu đang cao hơn so với cùng kỳ tháng trước.'
                    : 'Chi tiêu đang tiết kiệm hơn so với cùng kỳ tháng trước!'}
                </Text>
              </View>
            </View>
          )}
        </Card.Content>
      </Card>

      {/* AI Financial Health & Diagnosis */}
      <Card style={styles.card} mode="elevated">
        <Card.Title
          title={language === 'vi' ? 'Đánh giá AI Sức khỏe Tài chính' : 'AI Financial Health Diagnosis'}
          subtitle={language === 'vi' ? 'Phân tích tự động on-device chuẩn 50/30/20' : 'On-device automated analysis'}
          left={(props) => <Sparkles size={props.size} color={colors.secondary} />}
        />
        <Card.Content>
          <View style={styles.healthScoreRow}>
            <View style={[styles.scoreCircle, { borderColor: (healthAi.score || 50) >= 70 ? colors.primary : colors.secondary }]}>
              <Text variant="headlineMedium" style={styles.scoreText}>
                {healthAi.score || 50}
              </Text>
              <Text variant="labelSmall" style={styles.subtext}>/100</Text>
            </View>
            <View style={styles.healthDetails}>
              <Text variant="bodyMedium" style={styles.healthReply}>
                {healthAi.replyText}
              </Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* AI Smart Advice Card */}
      <Card style={styles.card} mode="outlined">
        <Card.Title
          title={language === 'vi' ? 'Lời khuyên AI Cá nhân hóa' : 'AI Personalized Advice'}
          left={(props) => <Lightbulb size={props.size} color={colors.primary} />}
        />
        <Card.Content>
          <Text variant="bodyMedium" style={styles.adviceText}>
            {adviceAi.replyText}
          </Text>
          <Text variant="labelSmall" style={styles.evidenceNote}>
            • {adviceAi.evidenceText}
          </Text>
        </Card.Content>
      </Card>

      {/* Category Breakdown */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title="Phân bổ chi tiêu theo danh mục" left={renderPieIcon} />
        <Card.Content>
          {categoryEntries.length === 0 ? (
            <View style={styles.emptyCategories}>
              <PieChart size={48} color={colors.outline} />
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
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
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
  totalExpense: {
    fontWeight: '700',
    color: colors.error,
    marginTop: 2,
  },
  incomeCol: {
    alignItems: 'flex-end',
  },
  totalIncome: {
    fontWeight: '700',
    color: colors.primary,
    marginTop: 2,
  },
  subtext: {
    color: colors.onSurfaceVariant,
  },
  savingsBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryContainer,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
  },
  savingsLabel: {
    color: colors.onPrimaryContainer,
    fontWeight: '500',
  },
  savingsRate: {
    fontWeight: '700',
    color: colors.primary,
  },
  momRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  momIconBox: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceVariant,
    justifyContent: 'center',
    alignItems: 'center',
  },
  momText: {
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
  },
  catName: {
    color: colors.onSurface,
    fontWeight: '600',
  },
  catAmount: {
    color: colors.onSurfaceVariant,
  },
  progressBar: {
    height: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.outlineVariant,
  },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.xs,
    borderRadius: borderRadius.md,
  },
  monthNavTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  monthsPillRow: {
    gap: spacing.xs,
  },
  monthsPillLabel: {
    color: colors.onSurfaceVariant,
  },
  monthsPillList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  monthChip: {
    backgroundColor: colors.surfaceVariant,
  },
  monthChipActive: {
    backgroundColor: colors.primaryContainer,
  },
  healthScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  scoreCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surfaceVariant,
  },
  scoreText: {
    fontWeight: '800',
    color: colors.onSurface,
    lineHeight: 30,
  },
  healthDetails: {
    flex: 1,
  },
  healthReply: {
    color: colors.onSurface,
    lineHeight: 20,
  },
  adviceText: {
    color: colors.onSurface,
    lineHeight: 22,
  },
  evidenceNote: {
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
});
