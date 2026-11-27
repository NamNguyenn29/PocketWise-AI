import React, { useEffect } from 'react';
import { StyleSheet, View, ScrollView, Image } from 'react-native';
import { Card, Text, Button, Divider, Surface } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { loadReceipts } from '../receiptSlice';
import { formatVND } from '../../../shared/utils/currency';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'ReceiptDetail'>;

export const ReceiptDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { receiptId } = route.params;
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const receipts = useAppSelector((state) => state.receipt.items);

  const receipt = receipts.find((r) => r.id === receiptId) || null;

  useEffect(() => {
    if (!receipt && auth.uid) {
      dispatch(loadReceipts(auth.uid));
    }
  }, [dispatch, auth.uid, receipt]);

  if (!receipt) {
    return (
      <View style={styles.center}>
        <Text variant="titleMedium">{t.common.empty}</Text>
        <Button mode="contained" onPress={() => navigation.goBack()} style={styles.backBtn}>
          {t.common.back}
        </Button>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {receipt.imageLocalPath ? (
        <Card style={styles.imageCard} mode="elevated">
          <Image
            source={{ uri: receipt.imageLocalPath }}
            style={styles.receiptImage}
            resizeMode="cover"
          />
        </Card>
      ) : null}

      <Card style={styles.heroCard} mode="elevated">
        <Card.Content style={styles.heroContent}>
          <Text variant="titleLarge" style={styles.merchantName}>
            {receipt.merchantName || 'Hóa đơn bán hàng'}
          </Text>
          <Text variant="displaySmall" style={styles.totalAmount}>
            {formatVND(receipt.total)}
          </Text>
          <Text variant="bodySmall" style={styles.dateText}>
            {receipt.receiptDate}
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={language === 'vi' ? 'Bóc tách tài chính' : 'Financial Breakdown'} />
        <Card.Content style={styles.breakdownList}>
          {receipt.subtotal ? (
            <View style={styles.breakdownRow}>
              <Text variant="bodyMedium" style={styles.label}>
                {language === 'vi' ? 'Tạm tính (Subtotal)' : 'Subtotal'}
              </Text>
              <Text variant="bodyMedium" style={styles.value}>
                {formatVND(receipt.subtotal)}
              </Text>
            </View>
          ) : null}

          {receipt.tax ? (
            <View style={styles.breakdownRow}>
              <Text variant="bodyMedium" style={styles.label}>
                {language === 'vi' ? 'Thuế (VAT)' : 'Tax'}
              </Text>
              <Text variant="bodyMedium" style={styles.value}>
                +{formatVND(receipt.tax)}
              </Text>
            </View>
          ) : null}

          {receipt.discount ? (
            <View style={styles.breakdownRow}>
              <Text variant="bodyMedium" style={styles.discountLabel}>
                {language === 'vi' ? 'Chiết khấu / Giảm giá' : 'Discount'}
              </Text>
              <Text variant="bodyMedium" style={styles.discountValue}>
                -{formatVND(receipt.discount)}
              </Text>
            </View>
          ) : null}

          <Divider style={styles.divider} />

          <View style={styles.breakdownRow}>
            <Text variant="titleMedium" style={styles.totalLabel}>
              {language === 'vi' ? 'Tổng thanh toán thực tế' : 'Total Net Payable'}
            </Text>
            <Text variant="titleMedium" style={styles.totalValue}>
              {formatVND(receipt.total)}
            </Text>
          </View>
        </Card.Content>
      </Card>

      {receipt.rawOcrText ? (
        <Card style={styles.card} mode="outlined">
          <Card.Title title={language === 'vi' ? 'Văn bản gốc bóc tách' : 'Extracted Text'} />
          <Card.Content>
            <Surface style={styles.ocrSurface}>
              <Text variant="bodySmall" style={styles.ocrText}>
                {receipt.rawOcrText.trim()}
              </Text>
            </Surface>
          </Card.Content>
        </Card>
      ) : null}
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtn: {
    marginTop: spacing.md,
  },
  imageCard: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  receiptImage: {
    width: '100%',
    height: 220,
    backgroundColor: colors.surfaceVariant,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  heroContent: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: 4,
  },
  merchantName: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  totalAmount: {
    fontWeight: '800',
    color: colors.primary,
  },
  dateText: {
    color: colors.onSurfaceVariant,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  breakdownList: {
    gap: spacing.xs,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  label: {
    color: colors.onSurfaceVariant,
  },
  value: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  discountLabel: {
    color: colors.secondary,
  },
  discountValue: {
    color: colors.secondary,
    fontWeight: '600',
  },
  divider: {
    backgroundColor: colors.outlineVariant,
    marginVertical: spacing.xs,
  },
  totalLabel: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  totalValue: {
    fontWeight: '800',
    color: colors.primary,
  },
  ocrSurface: {
    backgroundColor: colors.surfaceVariant,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  ocrText: {
    color: colors.onSurfaceVariant,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
});
