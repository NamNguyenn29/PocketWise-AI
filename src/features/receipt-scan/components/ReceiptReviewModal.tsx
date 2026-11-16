import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Modal, Portal, Text, TextInput, Button, Chip, Surface, HelperText } from 'react-native-paper';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { Receipt } from '../../../domain/entities/receipt';
import { ValidatedReceiptExtraction } from '../../../ai/extraction/extraction.schema';
import { ConsistencyReport } from '../../../ai/extraction/consistencyChecker';
import { DEFAULT_CATEGORIES } from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = {
  visible: boolean;
  draft: Receipt | null;
  extraction: ValidatedReceiptExtraction | null;
  consistency: ConsistencyReport | null;
  onDismiss: () => void;
  onConfirm: (confirmed: {
    merchant: string;
    date: string;
    total: number;
    categoryId: string;
    note?: string;
  }) => void;
};

export const ReceiptReviewModal: React.FC<Props> = ({
  visible,
  draft,
  extraction,
  consistency,
  onDismiss,
  onConfirm,
}) => {
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState('');
  const [totalStr, setTotalStr] = useState('');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (draft && extraction) {
      setMerchant(draft.merchantName || '');
      setDate(draft.receiptDate || new Date().toISOString().split('T')[0]);
      setTotalStr(draft.total ? String(draft.total) : '');
      setCategoryId(extraction.suggestedCategoryId || 'cat_food');
      setNote('');
      setError(null);
    }
  }, [draft, extraction, visible]);

  const handleConfirm = () => {
    const rawTotal = parseInt(totalStr.replace(/\D/g, ''), 10);
    if (!rawTotal || rawTotal <= 0) {
      setError('Vui lòng nhập tổng số tiền hợp lệ (> 0 VNĐ).');
      return;
    }

    if (!date.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError('Định dạng ngày phải là YYYY-MM-DD (Ví dụ: 2026-11-14).');
      return;
    }

    onConfirm({
      merchant: merchant.trim() || 'Hóa đơn mua sắm',
      date: date.trim(),
      total: rawTotal,
      categoryId,
      note: note.trim() || undefined,
    });
  };

  const expenseCategories = DEFAULT_CATEGORIES.filter((c) => c.type === 'expense');

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="titleLarge" style={styles.title}>
            Kiểm tra & Xác nhận hóa đơn
          </Text>
          <Text variant="bodySmall" style={styles.subtitle}>
            PocketWise đã bóc tách dữ liệu dưới đây. Hãy kiểm tra và điều chỉnh trước khi xác nhận.
          </Text>

          {/* Warnings & Discrepancies Alert */}
          {consistency && consistency.warnings.length > 0 ? (
            <Surface style={styles.warningSurface} elevation={0}>
              <View style={styles.warningHeader}>
                <AlertCircle size={20} color={colors.warning} />
                <Text variant="labelMedium" style={styles.warningTitle}>
                  Lưu ý từ hệ thống bóc tách:
                </Text>
              </View>
              {consistency.warnings.map((w, idx) => (
                <Text key={idx} variant="bodySmall" style={styles.warningText}>
                  • {w}
                </Text>
              ))}
            </Surface>
          ) : (
            <Surface style={styles.validSurface} elevation={0}>
              <View style={styles.warningHeader}>
                <CheckCircle2 size={18} color={colors.primary} />
                <Text variant="labelMedium" style={styles.validText}>
                  Số liệu hóa đơn khớp và hợp lệ!
                </Text>
              </View>
            </Surface>
          )}

          <TextInput
            label="Cửa hàng / Đơn vị"
            value={merchant}
            onChangeText={setMerchant}
            mode="outlined"
            style={styles.input}
          />

          <View style={styles.dateRow}>
            <TextInput
              label="Ngày giao dịch (YYYY-MM-DD)"
              value={date}
              onChangeText={setDate}
              mode="outlined"
              placeholder="2026-11-14"
              style={[styles.input, { flex: 1 }]}
            />
            <Button
              mode="contained-tonal"
              compact
              onPress={() => setDate(new Date().toISOString().split('T')[0])}
              style={styles.todayBtn}
            >
              Hôm nay
            </Button>
          </View>

          <TextInput
            label="Tổng tiền (VNĐ)"
            value={totalStr}
            onChangeText={(val) => {
              setTotalStr(val);
              if (error) setError(null);
            }}
            keyboardType="numeric"
            mode="outlined"
            style={styles.input}
          />

          <Text variant="labelMedium" style={styles.label}>
            Danh mục chi tiêu
          </Text>
          <View style={styles.chipGrid}>
            {expenseCategories.map((c) => (
              <Chip
                key={c.id}
                selected={categoryId === c.id}
                onPress={() => setCategoryId(c.id)}
                style={styles.chip}
              >
                {c.name}
              </Chip>
            ))}
          </View>

          {/* Extracted items breakdown */}
          {extraction && extraction.items.length > 0 ? (
            <View style={styles.itemsSection}>
              <Text variant="labelMedium" style={styles.label}>
                Các món hàng bóc tách ({extraction.items.length})
              </Text>
              {extraction.items.map((item, i) => (
                <View key={i} style={styles.itemRow}>
                  <Text variant="bodySmall" style={styles.itemName}>
                    {item.name}
                  </Text>
                  <Text variant="labelSmall" style={styles.itemPrice}>
                    {formatVND(item.totalPrice || 0)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <TextInput
            label="Ghi chú thêm"
            value={note}
            onChangeText={setNote}
            mode="outlined"
            style={styles.input}
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <View style={styles.btnRow}>
            <Button mode="outlined" onPress={onDismiss} style={styles.btn}>
              Hủy bỏ
            </Button>
            <Button mode="contained" onPress={handleConfirm} style={styles.btn}>
              Xác nhận lưu
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    margin: spacing.md,
    borderRadius: borderRadius.lg,
    maxHeight: '90%',
  },
  content: {
    gap: spacing.sm,
  },
  title: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  subtitle: {
    color: colors.onSurfaceVariant,
    marginBottom: spacing.xs,
  },
  warningSurface: {
    backgroundColor: '#FEF3C7',
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 4,
  },
  validSurface: {
    backgroundColor: colors.primaryContainer,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  warningTitle: {
    fontWeight: '600',
    color: '#92400E',
  },
  warningText: {
    color: '#92400E',
  },
  validText: {
    fontWeight: '600',
    color: colors.onPrimaryContainer,
  },
  input: {
    backgroundColor: colors.surface,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  todayBtn: {
    borderRadius: borderRadius.sm,
    marginTop: 6,
  },
  label: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    marginBottom: spacing.xs,
  },
  itemsSection: {
    backgroundColor: colors.surfaceVariant,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemName: {
    color: colors.onSurface,
    flex: 1,
  },
  itemPrice: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  btn: {
    borderRadius: borderRadius.md,
  },
});
