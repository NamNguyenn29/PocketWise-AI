import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Modal, Portal, Text, TextInput, Button, Chip, Surface, HelperText } from 'react-native-paper';
import { AlertCircle, CheckCircle2, FileText, Check } from 'lucide-react-native';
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

const renderFileTextIcon = ({ size, color }: { size: number; color: string }) => (
  <FileText size={size} color={color} />
);

const renderSelectedChipCheck = () => <Check size={14} color={colors.onPrimary} />;

const getLocalTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (draft && extraction) {
      setMerchant(draft.merchantName || '');
      setDate(draft.receiptDate || getLocalTodayIso());
      setTotalStr(draft.total ? String(draft.total) : '');
      setCategoryId(extraction.suggestedCategoryId || 'cat_food');
      setNote('');
      setShowRawOcr(false);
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
  const allWarnings = [...(consistency?.warnings || []), ...(extraction?.uncertainties || [])];
  const extractedItems = extraction?.items || [];

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="titleLarge" style={styles.title}>
            Kiểm tra & Xác nhận hóa đơn
          </Text>
          <Text variant="bodySmall" style={styles.subtitle}>
            Vui lòng kiểm tra lại tên cửa hàng, ngày giao dịch, tổng tiền thanh toán và chọn danh mục trước khi lưu.
          </Text>

          {allWarnings.length > 0 ? (
            <Surface style={styles.warningSurface} elevation={0}>
              <View style={styles.warningHeader}>
                <AlertCircle size={18} color={colors.warning} />
                <Text variant="labelMedium" style={styles.warningTitle}>
                  Lưu ý kiểm tra:
                </Text>
              </View>
              {allWarnings.map((w, idx) => (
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
                  Đã nhận diện khớp thông tin hóa đơn!
                </Text>
              </View>
            </Surface>
          )}

          {draft?.rawOcrText ? (
            <View>
              <Button
                mode="text"
                compact
                onPress={() => setShowRawOcr((prev) => !prev)}
                style={styles.ocrToggleBtn}
                icon={renderFileTextIcon}
              >
                {showRawOcr ? 'Ẩn văn bản OCR gốc' : 'Xem văn bản trên hóa đơn gốc'}
              </Button>
              {showRawOcr && (
                <Surface style={styles.ocrPreviewBox} elevation={0}>
                  <Text variant="bodySmall" style={styles.ocrPreviewText}>
                    {draft.rawOcrText}
                  </Text>
                </Surface>
              )}
            </View>
          ) : null}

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
              style={[styles.input, styles.dateInput]}
            />
            <Button
              mode="contained-tonal"
              compact
              onPress={() => setDate(getLocalTodayIso())}
              style={styles.todayBtn}
            >
              Hôm nay
            </Button>
          </View>

          <TextInput
            label="Tổng tiền thanh toán (VNĐ)"
            value={totalStr}
            onChangeText={(val) => {
              setTotalStr(val);
              if (error) {
                setError(null);
              }
            }}
            keyboardType="numeric"
            mode="outlined"
            style={styles.input}
          />

          {extractedItems.length > 0 ? (
            <Surface style={styles.itemsBox} elevation={0}>
              <Text variant="labelMedium" style={styles.itemsHeader}>
                Món hàng bóc tách ({extractedItems.length}):
              </Text>
              {extractedItems.slice(0, 6).map((item, idx) => (
                <View key={`${item.name}_${idx}`} style={styles.itemRow}>
                  <Text variant="bodySmall" style={styles.itemName} numberOfLines={1}>
                    {item.quantity && item.quantity > 1 ? `${item.quantity}x ` : ''}
                    {item.name}
                  </Text>
                  <Text variant="bodySmall" style={styles.itemPrice}>
                    {item.totalPrice ? formatVND(item.totalPrice) : '-'}
                  </Text>
                </View>
              ))}
            </Surface>
          ) : null}

          <Text variant="labelMedium" style={styles.label}>
            Danh mục chi tiêu
          </Text>
          <View style={styles.chipGrid}>
            {expenseCategories.map((c) => {
              const isSelected = categoryId === c.id;
              return (
                <Chip
                  key={c.id}
                  selected={isSelected}
                  showSelectedCheck={false}
                  icon={isSelected ? renderSelectedChipCheck : undefined}
                  onPress={() => setCategoryId(c.id)}
                  style={[styles.chip, isSelected ? styles.chipSelected : undefined]}
                  textStyle={isSelected ? styles.chipTextSelected : styles.chipText}
                >
                  {c.name}
                </Chip>
              );
            })}
          </View>

          <TextInput
            label="Ghi chú thêm (tùy chọn)"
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
    marginBottom: 2,
  },
  warningSurface: {
    backgroundColor: colors.secondaryContainer,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.warning,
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
    color: colors.onSecondaryContainer,
  },
  warningText: {
    color: colors.onSecondaryContainer,
  },
  validText: {
    fontWeight: '600',
    color: colors.onPrimaryContainer,
  },
  ocrToggleBtn: {
    alignSelf: 'flex-start',
  },
  ocrPreviewBox: {
    backgroundColor: colors.surfaceVariant,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  ocrPreviewText: {
    color: colors.onSurfaceVariant,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 17,
  },
  input: {
    backgroundColor: colors.surface,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateInput: {
    flex: 1,
  },
  todayBtn: {
    borderRadius: borderRadius.sm,
    marginTop: 6,
  },
  itemsBox: {
    backgroundColor: colors.surfaceVariant,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: 4,
  },
  itemsHeader: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemName: {
    flex: 1,
    color: colors.onSurfaceVariant,
  },
  itemPrice: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  label: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: borderRadius.sm,
  },
  chipSelected: {
    backgroundColor: colors.primary,
  },
  chipText: {
    color: colors.onSurface,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: colors.onPrimary,
    fontWeight: '700',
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
