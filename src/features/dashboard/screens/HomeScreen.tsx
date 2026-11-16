import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity } from 'react-native';
import { Card, Text, Button, Surface, Chip } from 'react-native-paper';
import { Wallet, TrendingUp, TrendingDown, Sparkles, LogOut, Edit3 } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signOutUser } from '../../auth/authSlice';
import { loadTransactions } from '../../transactions/transactionSlice';
import { fetchMonthlyIncome, updateMonthlyIncome, setSelectedMonth } from '../../income/incomeSlice';
import { computeMonthlySummary } from '../../../domain/services/financialMath.service';
import { formatVND } from '../../../shared/utils/currency';
import { useNavigation } from '@react-navigation/native';
import { MonthlyIncomeModal } from '../../income/components/MonthlyIncomeModal';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { useI18n } from '../../../i18n/useI18n';

const renderLogOutIcon = ({ size, color }: { size: number; color: string }) => (
  <LogOut size={size} color={color} />
);

const renderEditIcon = ({ size, color }: { size: number; color: string }) => (
  <Edit3 size={size} color={color} />
);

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
  const activeTransactions = transactions
    .filter((t) => !t.deletedAt && t.transactionDate.startsWith(selectedMonth))
    .slice(0, 5);

  const availableMonths = Array.from(
    new Set([
      selectedMonth,
      ...transactions
        .filter((tr) => !tr.deletedAt)
        .map((tr) => tr.transactionDate.substring(0, 7)),
    ])
  ).sort().reverse();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header Profile */}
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

      {/* Quick Month Selector */}
      {availableMonths.length > 1 && (
        <View style={styles.monthsPillRow}>
          <Text variant="bodySmall" style={styles.monthsPillLabel}>
            {language === 'vi' ? 'Tháng xem:' : 'Month:'}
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

      {/* Cash Flow Summary Card */}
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
              summary.estimatedCashFlow < 0 ? { color: colors.error } : null,
            ]}
          >
            {formatVND(summary.estimatedCashFlow)}
          </Text>

          <View style={styles.flowRow}>
            <View style={styles.flowItem}>
              <View style={[styles.flowBadge, { backgroundColor: colors.primaryContainer }]}>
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
              <View style={[styles.flowBadge, { backgroundColor: colors.errorContainer }]}>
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
        </Card.Content>
      </Card>

      {/* AI High-Priority Insight Preview */}
      <Surface style={styles.insightSurface} elevation={1}>
        <View style={styles.insightHeader}>
          <Sparkles size={20} color={colors.primary} />
          <Text variant="titleSmall" style={styles.insightTitle}>
            {language === 'vi' ? 'Gợi ý từ PocketWise AI' : 'Insight from PocketWise AI'}
          </Text>
        </View>
        <Text variant="bodyMedium" style={styles.insightText}>
          {summary.totalIncome > 0
            ? language === 'vi'
              ? `Tỷ lệ tiết kiệm tháng này đạt ${(summary.savingsRate * 100).toFixed(0)}%. Hãy tiếp tục duy trì ngân sách hợp lý!`
              : `Savings rate this month is ${(summary.savingsRate * 100).toFixed(0)}%. Keep up your healthy budget!`
            : language === 'vi'
            ? 'Chưa có thông tin thu nhập tháng này. Hãy bấm "Thu nhập" để thiết lập mức thu nhập của bạn.'
            : 'No income recorded for this month yet. Tap "Income" to configure your baseline.'}
        </Text>
      </Surface>

      {/* Recent Transactions List */}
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
                    {tx.merchantName || (tx.type === 'expense' ? (language === 'vi' ? 'Khoản chi tiêu' : 'Expense') : (language === 'vi' ? 'Khoản thu' : 'Income'))}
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

      {/* Monthly Income Modal */}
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
  insightSurface: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryContainer,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  insightTitle: {
    fontWeight: '600',
    color: colors.onPrimaryContainer,
  },
  insightText: {
    color: colors.onPrimaryContainer,
  },
  sectionHeader: {
    marginTop: spacing.sm,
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
  },
  monthChipActive: {
    backgroundColor: colors.primaryContainer,
  },
});
