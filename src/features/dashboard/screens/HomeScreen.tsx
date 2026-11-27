import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity } from 'react-native';
import { Card, Text, Button, Surface, Chip, ProgressBar } from 'react-native-paper';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  LogOut,
  Edit3,
  PiggyBank,
  AlertTriangle,
  Check,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signOutUser } from '../../auth/authSlice';
import { loadTransactions } from '../../transactions/transactionSlice';
import { fetchMonthlyIncome, updateMonthlyIncome, setSelectedMonth } from '../../income/incomeSlice';
import { computeMonthlySummary, computeCashFlowForecast } from '../../../domain/services/financialMath.service';
import { formatVND } from '../../../shared/utils/currency';
import { MonthlyIncomeModal } from '../../income/components/MonthlyIncomeModal';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { useI18n } from '../../../i18n/useI18n';

const renderLogOutIcon = ({ size, color }: { size: number; color: string }) => (
  <LogOut size={size} color={color} />
);

const renderEditIcon = ({ size, color }: { size: number; color: string }) => (
  <Edit3 size={size} color={color} />
);

const renderSelectedMonthCheck = () => <Check size={13} color={colors.onPrimary} />;

export const HomeScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);
  const { t, language } = useI18n();

  const [isIncomeModalVisible, setIsIncomeModalVisible] = useState(false);

  useEffect(() => {
    if (auth.uid) {
      dispatch(loadTransactions(auth.uid));
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const summary = computeMonthlySummary(selectedMonth, currentMonthIncome, transactions);
  const forecast = computeCashFlowForecast(selectedMonth, summary);

  const activeTransactions = transactions
    .filter((tr) => !tr.deletedAt && tr.transactionDate.startsWith(selectedMonth))
    .slice(0, 5);

  const availableMonths = Array.from(
    new Set([
      selectedMonth,
      ...transactions
        .filter((tr) => !tr.deletedAt)
        .map((tr) => tr.transactionDate.substring(0, 7)),
    ])
  )
    .sort()
    .reverse();

  const savingsPct = summary.totalIncome > 0 ? Math.max(0, Math.round(summary.savingsRate * 100)) : 0;
  const isDeficit = summary.totalIncome > 0 && summary.estimatedCashFlow < 0;
  const isCompletedMonth = forecast.remainingDays === 0;

  const formatTransactionTitle = (merchantName?: string, type?: 'expense' | 'income') => {
    const raw = (merchantName || '').trim();
    if (!raw || raw.toLowerCase() === 'income') {
      return type === 'income'
        ? language === 'vi'
          ? 'Thu nhập tháng'
          : 'Monthly Income'
        : language === 'vi'
        ? 'Khoản chi tiêu'
        : 'Expense';
    }
    if (raw.toLowerCase() === 'expense') {
      return language === 'vi' ? 'Khoản chi tiêu' : 'Expense';
    }
    return raw;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text variant="titleMedium" style={styles.greeting}>
            {t.dashboard.greeting},
          </Text>
          <Text variant="headlineSmall" style={styles.userName}>
            {auth.displayName || auth.email || (language === 'vi' ? 'Bạn' : 'Friend')}
          </Text>
        </View>
        <Button
          mode="text"
          onPress={() => dispatch(signOutUser())}
          icon={renderLogOutIcon}
          textColor={colors.error}
        >
          {t.settings.logout}
        </Button>
      </View>

      {availableMonths.length > 1 && (
        <View style={styles.monthsPillRow}>
          <Text variant="bodySmall" style={styles.monthsPillLabel}>
            {language === 'vi' ? 'Tháng xem:' : 'Month:'}
          </Text>
          <View style={styles.monthsPillList}>
            {availableMonths.map((m) => {
              const isSelected = m === selectedMonth;
              return (
                <Chip
                  key={m}
                  selected={isSelected}
                  showSelectedCheck={false}
                  icon={isSelected ? renderSelectedMonthCheck : undefined}
                  onPress={() => dispatch(setSelectedMonth(m))}
                  style={[styles.monthChip, isSelected ? styles.monthChipActive : undefined]}
                  textStyle={isSelected ? styles.monthChipTextActive : styles.monthChipText}
                >
                  {m}
                </Chip>
              );
            })}
          </View>
        </View>
      )}

      <Card style={styles.summaryCard} mode="elevated">
        <Card.Content>
          <View style={styles.cardHeaderRow}>
            <Text variant="labelLarge" style={styles.summaryLabel}>
              {t.dashboard.estimatedCashFlow} ({selectedMonth})
            </Text>
            <Button
              mode="text"
              compact
              icon={renderEditIcon}
              onPress={() => navigation.navigate('Income')}
            >
              {t.dashboard.income}
            </Button>
          </View>

          <Text
            variant="displaySmall"
            style={[
              styles.balanceText,
              summary.estimatedCashFlow < 0 ? styles.deficitBalanceText : undefined,
            ]}
          >
            {formatVND(summary.estimatedCashFlow)}
          </Text>

          <View style={styles.flowRow}>
            <View style={styles.flowItem}>
              <View style={[styles.flowBadge, styles.incomeBadgeBg]}>
                <TrendingUp size={16} color={colors.primary} />
              </View>
              <View>
                <Text variant="bodySmall" style={styles.flowTitle}>
                  {t.dashboard.income}
                </Text>
                <Text variant="titleSmall" style={styles.incomeAmount}>
                  {formatVND(summary.totalIncome)}
                </Text>
              </View>
            </View>

            <View style={styles.flowItem}>
              <View style={[styles.flowBadge, styles.expenseBadgeBg]}>
                <TrendingDown size={16} color={colors.error} />
              </View>
              <View>
                <Text variant="bodySmall" style={styles.flowTitle}>
                  {t.dashboard.expense}
                </Text>
                <Text variant="titleSmall" style={styles.expenseAmount}>
                  {formatVND(summary.totalExpense)}
                </Text>
              </View>
            </View>
          </View>

          {summary.totalExpense > 0 || summary.totalIncome > 0 ? (
            <View style={styles.forecastBar}>
              <Text variant="labelSmall" style={styles.forecastText}>
                {language === 'vi'
                  ? `TB ngày: ${formatVND(forecast.dailyBurnRate)}/ngày`
                  : `Avg: ${formatVND(forecast.dailyBurnRate)}/day`}
              </Text>
              {!isCompletedMonth && summary.totalIncome > 0 && (
                <Text variant="labelSmall" style={styles.forecastSafeText}>
                  {language === 'vi'
                    ? `An toàn: ${formatVND(forecast.safeToSpendPerDay)}/ngày`
                    : `Safe: ${formatVND(forecast.safeToSpendPerDay)}/day`}
                </Text>
              )}
            </View>
          ) : null}
        </Card.Content>
      </Card>

      <Surface
        style={[styles.savingsCard, isDeficit ? styles.savingsCardDeficit : undefined]}
        elevation={1}
      >
        <View style={styles.savingsTopRow}>
          <View style={styles.savingsTitleRow}>
            <View
              style={[
                styles.savingsIconWrap,
                isDeficit ? styles.expenseBadgeBg : styles.incomeBadgeBg,
              ]}
            >
              {isDeficit ? (
                <AlertTriangle size={18} color={colors.error} />
              ) : (
                <PiggyBank size={18} color={colors.primary} />
              )}
            </View>
            <View>
              <Text variant="titleSmall" style={styles.savingsTitle}>
                {summary.totalIncome === 0
                  ? language === 'vi'
                    ? 'Thiết lập thu nhập tháng'
                    : 'Set Monthly Income'
                  : isDeficit
                  ? language === 'vi'
                    ? 'Cảnh báo vượt thu nhập'
                    : 'Spending Exceeds Income'
                  : language === 'vi'
                  ? 'Tỷ lệ tích lũy dòng tiền'
                  : 'Monthly Savings Rate'}
              </Text>
              <Text variant="labelSmall" style={styles.savingsSubtitle}>
                {summary.totalIncome === 0
                  ? language === 'vi'
                    ? 'Bấm "Thu nhập" ở thẻ trên để theo dõi tỷ lệ tiết kiệm'
                    : 'Tap "Income" above to track your savings rate'
                  : isDeficit
                  ? `Chi vượt thu ${formatVND(Math.abs(summary.estimatedCashFlow))}`
                  : `Đã giữ lại ${formatVND(summary.estimatedCashFlow)} / mục tiêu ≥ 20%`}
              </Text>
            </View>
          </View>

          {summary.totalIncome > 0 && (
            <View
              style={[
                styles.pctPill,
                isDeficit ? styles.expenseBadgeBg : styles.incomeBadgeBg,
              ]}
            >
              <Text
                variant="titleSmall"
                style={isDeficit ? styles.pctTextDeficit : styles.pctTextPositive}
              >
                {isDeficit ? 'Âm' : `${savingsPct}%`}
              </Text>
            </View>
          )}
        </View>

        {summary.totalIncome > 0 && (
          <ProgressBar
            progress={isDeficit ? 1 : Math.min(1, summary.savingsRate)}
            color={isDeficit ? colors.error : colors.primary}
            style={styles.savingsProgress}
          />
        )}
      </Surface>

      <View style={styles.sectionHeader}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          {t.dashboard.recentTransactions} ({activeTransactions.length})
        </Text>
      </View>

      {activeTransactions.length === 0 ? (
        <Card style={styles.emptyCard} mode="outlined">
          <Card.Content style={styles.emptyContent}>
            <Wallet size={36} color={colors.outline} />
            <Text variant="bodyMedium" style={styles.emptyText}>
              {language === 'vi'
                ? `Chưa có giao dịch nào trong tháng ${selectedMonth}. Hãy thêm giao dịch để theo dõi!`
                : `No transactions recorded in ${selectedMonth}. Start tracking now!`}
            </Text>
          </Card.Content>
        </Card>
      ) : (
        <View style={styles.txList}>
          {activeTransactions.map((tx) => (
            <TouchableOpacity
              key={tx.id}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('TransactionDetail', { transactionId: tx.id })}
            >
              <Surface style={styles.txItem} elevation={0}>
                <View>
                  <Text variant="titleSmall" style={styles.txMerchant}>
                    {formatTransactionTitle(tx.merchantName, tx.type)}
                  </Text>
                  <Text variant="bodySmall" style={styles.txDate}>
                    {tx.transactionDate}
                  </Text>
                </View>
                <Text
                  variant="titleSmall"
                  style={tx.type === 'expense' ? styles.txExpense : styles.txIncome}
                >
                  {tx.type === 'expense' ? '-' : '+'}
                  {formatVND(tx.amount)}
                </Text>
              </Surface>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <MonthlyIncomeModal
        visible={isIncomeModalVisible}
        month={selectedMonth}
        currentIncome={currentMonthIncome}
        onDismiss={() => setIsIncomeModalVisible(false)}
        onSave={(inc) => {
          if (auth.uid) {
            dispatch(updateMonthlyIncome({ uid: auth.uid, income: inc }));
          }
        }}
      />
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  greeting: {
    color: colors.onSurfaceVariant,
  },
  userName: {
    fontWeight: '700',
    color: colors.onBackground,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: colors.onSurfaceVariant,
  },
  balanceText: {
    fontWeight: '700',
    color: colors.primary,
    marginVertical: spacing.xs,
  },
  deficitBalanceText: {
    color: colors.error,
  },
  flowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  flowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flowBadge: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  incomeBadgeBg: {
    backgroundColor: colors.primaryContainer,
  },
  expenseBadgeBg: {
    backgroundColor: colors.errorContainer,
  },
  flowTitle: {
    color: colors.onSurfaceVariant,
  },
  incomeAmount: {
    fontWeight: '600',
    color: colors.primary,
  },
  expenseAmount: {
    fontWeight: '600',
    color: colors.error,
  },
  forecastBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  forecastText: {
    color: colors.onSurfaceVariant,
    fontWeight: '500',
  },
  forecastSafeText: {
    color: colors.primary,
    fontWeight: '700',
  },
  savingsCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    gap: spacing.sm,
  },
  savingsCardDeficit: {
    borderColor: colors.errorContainer,
  },
  savingsTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  savingsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  savingsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  savingsTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  savingsSubtitle: {
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
  pctPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  pctTextDeficit: {
    fontWeight: '800',
    color: colors.error,
  },
  pctTextPositive: {
    fontWeight: '800',
    color: colors.primary,
  },
  savingsProgress: {
    height: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceVariant,
  },
  sectionHeader: {
    marginTop: spacing.xs,
  },
  sectionTitle: {
    fontWeight: '600',
    color: colors.onBackground,
  },
  emptyCard: {
    borderRadius: borderRadius.md,
    borderColor: colors.outlineVariant,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
  emptyText: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  txList: {
    gap: spacing.xs,
  },
  txItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  txMerchant: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  txDate: {
    color: colors.onSurfaceVariant,
  },
  txExpense: {
    fontWeight: '700',
    color: colors.error,
  },
  txIncome: {
    fontWeight: '700',
    color: colors.primary,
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
    borderRadius: borderRadius.sm,
  },
  monthChipActive: {
    backgroundColor: colors.primary,
  },
  monthChipText: {
    color: colors.onSurface,
    fontWeight: '500',
  },
  monthChipTextActive: {
    color: colors.onPrimary,
    fontWeight: '700',
  },
});
