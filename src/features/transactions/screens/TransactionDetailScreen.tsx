import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, Divider, Dialog, Portal } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { removeTransaction } from '../transactionSlice';
import { useI18n } from '../../../i18n/useI18n';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Trash2, Edit, Calendar, Tag, FileText, Store, ArrowLeft } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'TransactionDetail'>;

export const TransactionDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { transactionId } = route.params;
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);

  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  const tx = transactions.find((item) => item.id === transactionId);

  if (!tx) {
    return (
      <View style={styles.notFoundContainer}>
        <Text variant="titleMedium">{t.common.empty}</Text>
        <Button mode="contained" onPress={() => navigation.goBack()} style={{ marginTop: spacing.md }}>
          {t.common.back}
        </Button>
      </View>
    );
  }

  const handleDelete = async () => {
    setIsDeleteModalVisible(false);
    if (auth.uid) {
      await dispatch(removeTransaction({ uid: auth.uid, transactionId: tx.id }));
      navigation.goBack();
    }
  };

  const isExpense = tx.type === 'expense';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Amount Hero Card */}
      <Card style={styles.heroCard} mode="elevated">
        <Card.Content style={styles.heroContent}>
          <Text variant="labelLarge" style={styles.heroType}>
            {isExpense ? (language === 'vi' ? 'Khoản Chi Tiêu' : 'Expense') : (language === 'vi' ? 'Khoản Thu Nhập' : 'Income')}
          </Text>
          <Text
            variant="displaySmall"
            style={[styles.heroAmount, { color: isExpense ? colors.error : colors.primary }]}
          >
            {isExpense ? '-' : '+'}
            {formatVND(tx.amount)}
          </Text>
          <Text variant="bodySmall" style={styles.heroDate}>
            {tx.transactionDate}
          </Text>
        </Card.Content>
      </Card>

      {/* Details List */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.transactions.detailTitle} />
        <Card.Content style={styles.detailsList}>
          <View style={styles.detailItem}>
            <View style={styles.itemHeader}>
              <Store size={18} color={colors.primary} />
              <Text variant="bodyMedium" style={styles.itemLabel}>
                {t.transactions.merchant}
              </Text>
            </View>
            <Text variant="titleSmall" style={styles.itemValue}>
              {tx.merchantName || (language === 'vi' ? 'Không có' : 'None')}
            </Text>
          </View>

          <Divider style={styles.divider} />

          <View style={styles.detailItem}>
            <View style={styles.itemHeader}>
              <Tag size={18} color={colors.primary} />
              <Text variant="bodyMedium" style={styles.itemLabel}>
                {t.transactions.category}
              </Text>
            </View>
            <Text variant="titleSmall" style={styles.itemValue}>
              {tx.categoryId}
            </Text>
          </View>

          <Divider style={styles.divider} />

          <View style={styles.detailItem}>
            <View style={styles.itemHeader}>
              <Calendar size={18} color={colors.primary} />
              <Text variant="bodyMedium" style={styles.itemLabel}>
                {t.transactions.date}
              </Text>
            </View>
            <Text variant="titleSmall" style={styles.itemValue}>
              {tx.transactionDate}
            </Text>
          </View>

          <Divider style={styles.divider} />

          <View style={styles.detailItem}>
            <View style={styles.itemHeader}>
              <FileText size={18} color={colors.primary} />
              <Text variant="bodyMedium" style={styles.itemLabel}>
                {t.transactions.note}
              </Text>
            </View>
            <Text variant="bodyMedium" style={styles.itemValue}>
              {tx.note || (language === 'vi' ? 'Không có ghi chú' : 'No notes')}
            </Text>
          </View>

          {tx.receiptId && (
            <>
              <Divider style={styles.divider} />
              <View style={styles.detailItem}>
                <Text variant="bodySmall" style={styles.receiptLinkedText}>
                  ✓ {t.transactions.receiptLinked}: {tx.receiptId}
                </Text>
                <Button
                  mode="text"
                  compact
                  onPress={() => navigation.navigate('ReceiptDetail', { receiptId: tx.receiptId! })}
                >
                  {t.common.details}
                </Button>
              </View>
            </>
          )}
        </Card.Content>
      </Card>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <Button
          mode="contained"
          icon={({ size, color }) => <Edit size={size} color={color} />}
          onPress={() => navigation.navigate('EditTransaction', { transactionId: tx.id })}
          style={styles.editBtn}
        >
          {t.common.edit}
        </Button>

        <Button
          mode="outlined"
          textColor={colors.error}
          icon={({ size, color }) => <Trash2 size={size} color={color} />}
          onPress={() => setIsDeleteModalVisible(true)}
          style={styles.deleteBtn}
        >
          {t.common.delete}
        </Button>
      </View>

      {/* Delete Confirmation Dialog */}
      <Portal>
        <Dialog visible={isDeleteModalVisible} onDismiss={() => setIsDeleteModalVisible(false)}>
          <Dialog.Title>{t.transactions.deleteConfirmTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t.transactions.deleteConfirmMsg}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setIsDeleteModalVisible(false)}>{t.common.cancel}</Button>
            <Button textColor={colors.error} onPress={handleDelete}>
              {t.common.delete}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  heroContent: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
  heroType: {
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  heroAmount: {
    fontWeight: '800',
  },
  heroDate: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderColor: colors.outlineVariant,
  },
  detailsList: {
    gap: spacing.sm,
  },
  detailItem: {
    gap: 4,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itemLabel: {
    color: colors.onSurfaceVariant,
  },
  itemValue: {
    fontWeight: '600',
    color: colors.onSurface,
    paddingLeft: spacing.md,
  },
  divider: {
    backgroundColor: colors.outlineVariant,
    marginVertical: spacing.xs,
  },
  receiptLinkedText: {
    color: colors.primary,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  editBtn: {
    flex: 1,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
  },
  deleteBtn: {
    flex: 1,
    borderRadius: borderRadius.md,
    borderColor: colors.error,
  },
});
