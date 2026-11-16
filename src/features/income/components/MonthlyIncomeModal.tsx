import React, { useState, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Modal, Portal, Text, TextInput, Button, HelperText } from 'react-native-paper';
import { MonthlyIncome } from '../../../domain/entities/income';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = {
  visible: boolean;
  month: string;
  currentIncome: MonthlyIncome | null;
  onDismiss: () => void;
  onSave: (income: MonthlyIncome) => void;
};

export const MonthlyIncomeModal: React.FC<Props> = ({
  visible,
  month,
  currentIncome,
  onDismiss,
  onSave,
}) => {
  const [amountStr, setAmountStr] = useState('');
  const [otherIncomeStr, setOtherIncomeStr] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentIncome) {
      setAmountStr(currentIncome.amount ? String(currentIncome.amount) : '');
      setOtherIncomeStr(currentIncome.otherIncome ? String(currentIncome.otherIncome) : '');
      setNote(currentIncome.note || '');
    } else {
      setAmountStr('');
      setOtherIncomeStr('');
      setNote('');
    }
  }, [currentIncome, visible]);

  const handleSave = () => {
    const rawAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
    const rawOther = parseInt(otherIncomeStr.replace(/\D/g, ''), 10) || 0;

    if (rawAmount < 0 || rawOther < 0) {
      setError('Số tiền thu nhập không thể âm.');
      return;
    }

    const updated: MonthlyIncome = {
      id: month,
      amount: rawAmount,
      otherIncome: rawOther > 0 ? rawOther : undefined,
      note: note.trim() || undefined,
      createdAt: currentIncome?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(updated);
    onDismiss();
  };

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={styles.container}>
        <Text variant="titleLarge" style={styles.title}>
          Thu nhập tháng {month}
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          Cập nhật mức thu nhập chính và các nguồn thu phụ để PocketWise tính toán dòng tiền chính xác.
        </Text>

        <View style={styles.form}>
          <TextInput
            label="Thu nhập chính (VNĐ)"
            value={amountStr}
            onChangeText={(val) => {
              setAmountStr(val);
              if (error) {
                setError(null);
              }
            }}
            keyboardType="numeric"
            mode="outlined"
            placeholder="Ví dụ: 20000000"
            style={styles.input}
          />

          <TextInput
            label="Thu nhập phụ / Thưởng (VNĐ)"
            value={otherIncomeStr}
            onChangeText={setOtherIncomeStr}
            keyboardType="numeric"
            mode="outlined"
            placeholder="Ví dụ: 2000000"
            style={styles.input}
          />

          <TextInput
            label="Ghi chú (tùy chọn)"
            value={note}
            onChangeText={setNote}
            mode="outlined"
            style={styles.input}
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <View style={styles.btnRow}>
            <Button mode="outlined" onPress={onDismiss} style={styles.btn}>
              Hủy
            </Button>
            <Button mode="contained" onPress={handleSave} style={styles.btn}>
              Lưu thu nhập
            </Button>
          </View>
        </View>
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
  },
  title: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  subtitle: {
    color: colors.onSurfaceVariant,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  form: {
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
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
