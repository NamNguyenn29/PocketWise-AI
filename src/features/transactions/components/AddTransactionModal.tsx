import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Modal, Portal, Text, TextInput, Button, SegmentedButtons, Chip, HelperText } from 'react-native-paper';
import { DEFAULT_CATEGORIES } from '../../../domain/constants/categories';
import { Transaction } from '../../../domain/entities/transaction';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = {
  visible: boolean;
  uid: string;
  onDismiss: () => void;
  onSave: (tx: Transaction) => void;
};

export const AddTransactionModal: React.FC<Props> = ({ visible, uid, onDismiss, onSave }) => {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState(DEFAULT_CATEGORIES[0].id);
  const [merchantName, setMerchantName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const availableCategories = DEFAULT_CATEGORIES.filter((c) => c.type === type);

  const handleSave = () => {
    const rawAmount = parseInt(amountStr.replace(/\D/g, ''), 10);
    if (!rawAmount || rawAmount <= 0) {
      setError('Vui lòng nhập số tiền hợp lệ (> 0 VNĐ)');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const newTx: Transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      uid,
      type,
      categoryId,
      amount: rawAmount,
      transactionDate: today,
      merchantName: merchantName.trim() || undefined,
      note: note.trim() || undefined,
      source: 'manual',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(newTx);
    resetForm();
    onDismiss();
  };

  const resetForm = () => {
    setAmountStr('');
    setMerchantName('');
    setNote('');
    setError(null);
    setCategoryId(DEFAULT_CATEGORIES[0].id);
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={() => {
          resetForm();
          onDismiss();
        }}
        contentContainerStyle={styles.modalContainer}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="titleLarge" style={styles.title}>
            Thêm giao dịch mới
          </Text>

          <SegmentedButtons
            value={type}
            onValueChange={(val) => {
              const newType = val as 'expense' | 'income';
              setType(newType);
              const firstCat = DEFAULT_CATEGORIES.find((c) => c.type === newType);
              if (firstCat) {
                setCategoryId(firstCat.id);
              }
            }}
            buttons={[
              { value: 'expense', label: 'Chi tiêu' },
              { value: 'income', label: 'Thu nhập' },
            ]}
            style={styles.segmented}
          />

          <TextInput
            label="Số tiền (VNĐ)"
            value={amountStr}
            onChangeText={(val) => {
              setAmountStr(val);
              if (error) {
                setError(null);
              }
            }}
            keyboardType="numeric"
            mode="outlined"
            placeholder="Ví dụ: 50000"
            style={styles.input}
          />

          <TextInput
            label="Cửa hàng / Đối tác"
            value={merchantName}
            onChangeText={setMerchantName}
            mode="outlined"
            placeholder="Ví dụ: Siêu thị WinMart, Highlands..."
            style={styles.input}
          />

          <Text variant="labelMedium" style={styles.catLabel}>
            Danh mục
          </Text>
          <View style={styles.chipGrid}>
            {availableCategories.map((c) => (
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

          <TextInput
            label="Ghi chú (tùy chọn)"
            value={note}
            onChangeText={setNote}
            mode="outlined"
            style={styles.input}
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <View style={styles.buttonRow}>
            <Button
              mode="outlined"
              onPress={() => {
                resetForm();
                onDismiss();
              }}
              style={styles.btn}
            >
              Hủy
            </Button>
            <Button mode="contained" onPress={handleSave} style={styles.btn}>
              Lưu
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    margin: spacing.md,
    borderRadius: borderRadius.lg,
    maxHeight: '85%',
  },
  content: {
    gap: spacing.sm,
  },
  title: {
    fontWeight: '700',
    color: colors.onSurface,
    marginBottom: spacing.xs,
  },
  segmented: {
    marginVertical: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
  },
  catLabel: {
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
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  btn: {
    borderRadius: borderRadius.md,
    minWidth: 90,
  },
});
