import React, { useEffect } from 'react';
import { StyleSheet, View, FlatList, TouchableOpacity } from 'react-native';
import { Text, Surface, Chip, ActivityIndicator } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ReceiptText, ArrowRight } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { loadReceipts } from '../receiptSlice';
import { Receipt } from '../../../domain/entities/receipt';
import { formatVND } from '../../../shared/utils/currency';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'ReceiptHistory'>;

export const ReceiptHistoryScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const { items: receipts, isLoadingHistory } = useAppSelector((state) => state.receipt);

  useEffect(() => {
    if (auth.uid) {
      dispatch(loadReceipts(auth.uid));
    }
  }, [dispatch, auth.uid]);

  const renderReceiptItem = ({ item }: { item: Receipt }) => {
    const isConfirmed = item.extractionStatus === 'confirmed';

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => navigation.navigate('ReceiptDetail', { receiptId: item.id })}
      >
        <Surface style={styles.cardItem} elevation={1}>
          <View style={styles.leftCol}>
            <View style={styles.iconBox}>
              <ReceiptText size={24} color={colors.primary} />
            </View>
            <View style={styles.metaCol}>
              <Text variant="titleMedium" style={styles.merchantText}>
                {item.merchantName || 'Hóa đơn'}
              </Text>
              <Text variant="bodySmall" style={styles.dateText}>
                {item.receiptDate || item.createdAt.substring(0, 10)}
              </Text>
              <Chip
                compact
                style={[styles.statusChip, isConfirmed ? styles.chipConfirmed : styles.chipDraft]}
                textStyle={styles.chipLabel}
              >
                {isConfirmed
                  ? language === 'vi'
                    ? 'Đã xác nhận'
                    : 'Confirmed'
                  : language === 'vi'
                  ? 'Bản nháp'
                  : 'Draft'}
              </Chip>
            </View>
          </View>

          <View style={styles.rightCol}>
            <Text variant="titleMedium" style={styles.amountText}>
              {formatVND(item.total)}
            </Text>
            <ArrowRight size={18} color={colors.onSurfaceVariant} />
          </View>
        </Surface>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {isLoadingHistory && receipts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : receipts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ReceiptText size={48} color={colors.outline} />
          <Text variant="titleMedium" style={styles.emptyTitle}>
            {language === 'vi' ? 'Chưa có hóa đơn nào' : 'No receipts yet'}
          </Text>
          <Text variant="bodySmall" style={styles.emptySub}>
            {language === 'vi'
              ? 'Các hóa đơn bạn đã quét và xử lý bằng AI sẽ xuất hiện tại đây.'
              : 'Receipts processed with on-device AI will appear here.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={receipts}
          keyExtractor={(item) => item.id}
          renderItem={renderReceiptItem}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metaCol: {
    gap: 2,
    flex: 1,
  },
  merchantText: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  dateText: {
    color: colors.onSurfaceVariant,
  },
  statusChip: {
    alignSelf: 'flex-start',
    marginTop: 2,
    height: 24,
  },
  chipConfirmed: {
    backgroundColor: colors.primaryContainer,
  },
  chipDraft: {
    backgroundColor: colors.secondaryContainer,
  },
  chipLabel: {
    fontSize: 11,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  amountText: {
    fontWeight: '800',
    color: colors.onSurface,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  emptySub: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
});
