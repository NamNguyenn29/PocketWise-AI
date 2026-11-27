import React, { useState } from 'react';
import { StyleSheet, View, FlatList, TouchableOpacity } from 'react-native';
import { Text, Searchbar, FAB, Surface, Dialog, Portal, Button, Chip } from 'react-native-paper';
import { ReceiptText, Plus, Filter, ArrowRight, X } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import {
  removeTransaction,
  setSearchKeyword,
  setFilterType,
  setFilterCategory,
} from '../transactionSlice';
import {
  DEFAULT_CATEGORIES,
  getCategoryDisplayName,
  normalizeCategoryId,
} from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { Transaction } from '../../../domain/entities/transaction';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderPlusIcon = ({ size, color }: { size: number; color: string }) => (
  <Plus size={size} color={color} />
);

const renderFilterIcon = ({ size, color }: { size: number; color: string }) => (
  <Filter size={size} color={color} />
);

const renderClearIcon = ({ size, color }: { size: number; color: string }) => (
  <X size={size} color={color} />
);

export const TransactionsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const {
    items: transactions,
    searchKeyword,
    filterType,
    filterCategory,
  } = useAppSelector((state) => state.transactions);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const hasActiveFilter = filterType !== 'all' || filterCategory !== null;

  const filteredTransactions = transactions.filter((tx) => {
    if (tx.deletedAt) {
      return false;
    }
    if (filterType !== 'all' && tx.type !== filterType) {
      return false;
    }
    if (filterCategory && normalizeCategoryId(tx.categoryId) !== normalizeCategoryId(filterCategory)) {
      return false;
    }
    if (!searchKeyword.trim()) {
      return true;
    }
    const q = searchKeyword.toLowerCase();
    const merchantMatch = tx.merchantName?.toLowerCase().includes(q);
    const noteMatch = tx.note?.toLowerCase().includes(q);
    const cat = DEFAULT_CATEGORIES.find((c) => c.id === normalizeCategoryId(tx.categoryId));
    const catMatch = cat?.name.toLowerCase().includes(q);
    return Boolean(merchantMatch || noteMatch || catMatch);
  });

  const getCategoryName = (catId: string) => {
    return getCategoryDisplayName(catId, t.categories);
  };

  const confirmDelete = () => {
    if (deleteTargetId && auth.uid) {
      dispatch(removeTransaction({ uid: auth.uid, transactionId: deleteTargetId }));
      setDeleteTargetId(null);
    }
  };

  const clearFilters = () => {
    dispatch(setFilterType('all'));
    dispatch(setFilterCategory(null));
    dispatch(setSearchKeyword(''));
  };

  const renderItem = ({ item }: { item: Transaction }) => (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => navigation.navigate('TransactionDetail', { transactionId: item.id })}
    >
      <Surface style={styles.card} elevation={1}>
        <View style={styles.cardLeft}>
          <View style={styles.catBadge}>
            <Text variant="labelSmall" style={styles.catBadgeText}>
              {getCategoryName(item.categoryId)}
            </Text>
          </View>
          <Text variant="titleMedium" style={styles.merchantText}>
            {item.merchantName ||
              (item.type === 'expense'
                ? language === 'vi'
                  ? 'Chi tiêu'
                  : 'Expense'
                : language === 'vi'
                ? 'Thu nhập'
                : 'Income')}
          </Text>
          <Text variant="bodySmall" style={styles.dateText}>
            {item.transactionDate} {item.note ? `• ${item.note}` : ''}
          </Text>
        </View>

        <View style={styles.cardRight}>
          <Text
            variant="titleMedium"
            style={item.type === 'expense' ? styles.expenseText : styles.incomeText}
          >
            {item.type === 'expense' ? '-' : '+'}
            {formatVND(item.amount)}
          </Text>
          <ArrowRight size={16} color={colors.onSurfaceVariant} />
        </View>
      </Surface>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <Searchbar
          placeholder={t.transactions.searchPlaceholder}
          onChangeText={(val) => dispatch(setSearchKeyword(val))}
          value={searchKeyword}
          style={styles.searchbar}
        />
        <Button
          mode={hasActiveFilter ? 'contained' : 'contained-tonal'}
          icon={renderFilterIcon}
          onPress={() => navigation.navigate('SearchFilter')}
          style={styles.filterBtn}
        >
          {t.common.filter}
        </Button>
      </View>

      {hasActiveFilter ? (
        <View style={styles.activeFilterRow}>
          {filterType !== 'all' ? (
            <Chip compact style={styles.activeChip}>
              {filterType === 'expense'
                ? t.transactions.filterExpense
                : t.transactions.filterIncome}
            </Chip>
          ) : null}
          {filterCategory ? (
            <Chip compact style={styles.activeChip}>
              {getCategoryName(filterCategory)}
            </Chip>
          ) : null}
          <Button mode="text" compact icon={renderClearIcon} onPress={clearFilters}>
            {t.common.reset}
          </Button>
        </View>
      ) : null}

      {filteredTransactions.length === 0 ? (
        <View style={styles.emptyState}>
          <ReceiptText size={48} color={colors.outline} />
          <Text variant="titleMedium" style={styles.emptyText}>
            {t.common.empty}
          </Text>
          <Text variant="bodySmall" style={styles.emptySubtext}>
            {language === 'vi'
              ? 'Chưa có giao dịch nào phù hợp.'
              : 'No matching transactions found.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredTransactions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
        />
      )}

      <FAB
        icon={renderPlusIcon}
        style={styles.fab}
        color={colors.onPrimary}
        onPress={() => navigation.navigate('AddTransaction')}
      />

      <Portal>
        <Dialog visible={Boolean(deleteTargetId)} onDismiss={() => setDeleteTargetId(null)}>
          <Dialog.Title>{t.transactions.deleteConfirmTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t.transactions.deleteConfirmMsg}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteTargetId(null)}>{t.common.cancel}</Button>
            <Button textColor={colors.error} onPress={confirmDelete}>
              {t.common.delete}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  searchbar: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  filterBtn: {
    borderRadius: borderRadius.md,
    justifyContent: 'center',
  },
  activeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
    gap: spacing.xs,
  },
  activeChip: {
    backgroundColor: colors.primaryContainer,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 96,
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  cardLeft: {
    flex: 1,
    gap: 2,
  },
  catBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryContainer,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginBottom: 2,
  },
  catBadgeText: {
    color: colors.onPrimaryContainer,
    fontWeight: '600',
  },
  merchantText: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  dateText: {
    color: colors.onSurfaceVariant,
  },
  cardRight: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  expenseText: {
    fontWeight: '700',
    color: colors.error,
  },
  incomeText: {
    fontWeight: '700',
    color: colors.success,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.onSurface,
    fontWeight: '600',
  },
  emptySubtext: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
  },
});
