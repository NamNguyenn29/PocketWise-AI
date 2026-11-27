import React, { useEffect } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, ProgressBar, Surface } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Plus, PiggyBank, AlertTriangle, CheckCircle2 } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { fetchBudgets } from '../budgetSlice';
import { getCategoryDisplayName, normalizeCategoryId } from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Budget'>;

const renderPlusIcon = ({ size, color }: { size: number; color: string }) => (
  <Plus size={size} color={color} />
);

export const BudgetScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const budgets = useAppSelector((state) => state.budgets.items);
  const transactions = useAppSelector((state) => state.transactions.items);
  const selectedMonth = useAppSelector((state) => state.income.selectedMonth);

  useEffect(() => {
    if (auth.uid) {
      dispatch(fetchBudgets({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const activeTxs = transactions.filter(
    (tx) => !tx.deletedAt && tx.type === 'expense' && tx.transactionDate.startsWith(selectedMonth)
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.headerCard} mode="elevated">
        <Card.Content style={styles.headerContent}>
          <PiggyBank size={32} color={colors.primary} />
          <View style={styles.headerText}>
            <Text variant="titleMedium" style={styles.headerTitle}>
              {t.budget.title} ({selectedMonth})
            </Text>
            <Text variant="bodySmall" style={styles.headerSub}>
              {language === 'vi'
                ? 'Thiết lập hạn mức chi tiêu để kiểm soát tài chính'
                : 'Set category thresholds to maintain financial health'}
            </Text>
          </View>
        </Card.Content>
      </Card>

      {budgets.length === 0 ? (
        <Card style={styles.emptyCard} mode="outlined">
          <Card.Content style={styles.emptyContent}>
            <Text variant="bodyMedium" style={styles.emptyText}>
              {language === 'vi'
                ? 'Chưa có hạn mức ngân sách nào cho tháng này. Hãy tạo ngân sách đầu tiên!'
                : 'No budget set for this month yet. Create your first category limit!'}
            </Text>
            <Button
              mode="contained"
              icon={renderPlusIcon}
              onPress={() => navigation.navigate('AddBudget')}
              style={styles.addBtn}
            >
              {t.budget.addTitle}
            </Button>
          </Card.Content>
        </Card>
      ) : (
        <View style={styles.budgetList}>
          {budgets.map((b) => {
            const normalizedBudgetCat = normalizeCategoryId(b.categoryId);
            const spent = activeTxs
              .filter((tx) => normalizeCategoryId(tx.categoryId) === normalizedBudgetCat)
              .reduce((sum, tx) => sum + tx.amount, 0);

            const ratio = b.limitAmount > 0 ? Math.min(1, spent / b.limitAmount) : 0;
            const isOver = spent > b.limitAmount;
            const isNear = ratio >= 0.8 && !isOver;

            return (
              <Surface key={b.id} style={styles.budgetItem} elevation={1}>
                <View style={styles.budgetTopRow}>
                  <Text variant="titleMedium" style={styles.categoryName}>
                    {getCategoryDisplayName(b.categoryId, t.categories)}
                  </Text>
                  <View style={styles.statusBadge}>
                    {isOver ? (
                      <AlertTriangle size={14} color={colors.error} />
                    ) : (
                      <CheckCircle2 size={14} color={colors.success} />
                    )}
                    <Text
                      variant="labelSmall"
                      style={isOver ? styles.statusTextOver : styles.statusTextSafe}
                    >
                      {isOver
                        ? t.budget.statusOver
                        : isNear
                        ? t.budget.statusWarning
                        : t.budget.statusGood}
                    </Text>
                  </View>
                </View>

                <ProgressBar
                  progress={ratio}
                  color={isOver ? colors.error : isNear ? colors.warning : colors.primary}
                  style={styles.progressBar}
                />

                <View style={styles.budgetBottomRow}>
                  <Text variant="bodySmall" style={styles.spentText}>
                    {t.budget.spent}: <Text style={styles.boldAmount}>{formatVND(spent)}</Text>
                  </Text>
                  <Text variant="bodySmall" style={styles.limitText}>
                    {t.budget.remaining}:{' '}
                    <Text style={styles.boldAmount}>
                      {formatVND(Math.max(0, b.limitAmount - spent))}
                    </Text>
                  </Text>
                </View>
              </Surface>
            );
          })}
        </View>
      )}

      {budgets.length > 0 && (
        <Button
          mode="contained"
          icon={renderPlusIcon}
          onPress={() => navigation.navigate('AddBudget')}
          style={styles.floatingAddBtn}
        >
          {t.budget.addTitle}
        </Button>
      )}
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
    paddingBottom: spacing.xxl,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  headerSub: {
    color: colors.onSurfaceVariant,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.onSurfaceVariant,
  },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  budgetList: {
    gap: spacing.sm,
  },
  budgetItem: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.xs,
  },
  budgetTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryName: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusTextOver: {
    color: colors.error,
    fontWeight: '600',
  },
  statusTextSafe: {
    color: colors.success,
    fontWeight: '600',
  },
  progressBar: {
    height: 8,
    borderRadius: borderRadius.full,
    marginVertical: spacing.xs,
    backgroundColor: colors.surfaceVariant,
  },
  budgetBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  spentText: {
    color: colors.onSurfaceVariant,
  },
  limitText: {
    color: colors.onSurfaceVariant,
  },
  boldAmount: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  floatingAddBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
});
