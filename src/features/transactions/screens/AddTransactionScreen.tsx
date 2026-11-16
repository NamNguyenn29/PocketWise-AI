import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, SegmentedButtons, Chip } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { saveTransaction } from '../transactionSlice';
import { Transaction } from '../../../domain/entities/transaction';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Check } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'AddTransaction'>;

const CATEGORIES = [
  { id: 'cat_food', labelKey: 'cat_food' },
  { id: 'cat_transport', labelKey: 'cat_transport' },
  { id: 'cat_shopping', labelKey: 'cat_shopping' },
  { id: 'cat_housing', labelKey: 'cat_housing' },
  { id: 'cat_health', labelKey: 'cat_health' },
  { id: 'cat_entertainment', labelKey: 'cat_entertainment' },
  { id: 'cat_education', labelKey: 'cat_education' },
  { id: 'cat_other', labelKey: 'cat_other' },
];

export const AddTransactionScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t } = useI18n();
  const auth = useAppSelector((state) => state.auth);

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [categoryId, setCategoryId] = useState('cat_food');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async () => {
    const parsedAmount = parseInt(amount.replace(/[.,\s]/g, ''), 10);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Vui lòng nhập số tiền hợp lệ (> 0).');
      return;
    }
    if (!auth.uid) return;

    setErrorMsg(null);
    const newTx: Transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      uid: auth.uid,
      amount: parsedAmount,
      categoryId,
      transactionDate: date,
      type,
      merchantName: merchantName.trim() || undefined,
      note: note.trim() || undefined,
      source: 'manual',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await dispatch(saveTransaction(newTx));
    navigation.goBack();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.transactions.addTransaction} />
        <Card.Content style={styles.form}>
          <SegmentedButtons
            value={type}
            onValueChange={(val) => setType(val as 'expense' | 'income')}
            buttons={[
              {
                value: 'expense',
                label: t.transactions.filterExpense,
                style: type === 'expense' ? { backgroundColor: colors.errorContainer } : undefined,
              },
              {
                value: 'income',
                label: t.transactions.filterIncome,
                style: type === 'income' ? { backgroundColor: colors.primaryContainer } : undefined,
              },
            ]}
          />

          <TextInput
            label={`${t.transactions.amount} (VNĐ)`}
            value={amount}
            onChangeText={(val) => {
              setAmount(val);
              setErrorMsg(null);
            }}
            keyboardType="numeric"
            mode="outlined"
            placeholder="50,000"
            error={!!errorMsg}
            style={styles.input}
          />
          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <TextInput
            label={t.transactions.merchant}
            value={merchantName}
            onChangeText={setMerchantName}
            placeholder="WinMart, Cơm trưa..."
            mode="outlined"
            style={styles.input}
          />

          <TextInput
            label={`${t.transactions.date} (YYYY-MM-DD)`}
            value={date}
            onChangeText={setDate}
            mode="outlined"
            style={styles.input}
          />

          <Text variant="labelLarge" style={styles.categoryLabel}>
            {t.transactions.category}:
          </Text>
          <View style={styles.chipGrid}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.id}
                selected={categoryId === c.id}
                onPress={() => setCategoryId(c.id)}
                style={[styles.chip, categoryId === c.id ? styles.selectedChip : undefined]}
              >
                {t.categories[c.labelKey as keyof typeof t.categories] || c.id}
              </Chip>
            ))}
          </View>

          <TextInput
            label={t.transactions.note}
            value={note}
            onChangeText={setNote}
            mode="outlined"
            multiline
            numberOfLines={2}
            style={styles.input}
          />

          <Button
            mode="contained"
            icon={({ size, color }) => <Check size={size} color={color} />}
            onPress={handleSave}
            style={styles.saveBtn}
            contentStyle={styles.btnContent}
          >
            {t.common.save}
          </Button>
        </Card.Content>
      </Card>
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
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  form: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
  },
  categoryLabel: {
    color: colors.onSurface,
    marginTop: spacing.xs,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    backgroundColor: colors.surfaceVariant,
  },
  selectedChip: {
    backgroundColor: colors.primaryContainer,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  btnContent: {
    paddingVertical: spacing.xs,
  },
});
