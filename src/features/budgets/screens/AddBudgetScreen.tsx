import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, Chip, HelperText } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { saveBudget } from '../budgetSlice';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Check } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'AddBudget'>;

const CATEGORIES = [
  'cat_food',
  'cat_transport',
  'cat_shopping',
  'cat_housing',
  'cat_health',
  'cat_entertainment',
  'cat_education',
  'cat_other',
];

export const AddBudgetScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t } = useI18n();
  const auth = useAppSelector((state) => state.auth);

  const currentMonth = new Date().toISOString().substring(0, 7);
  const [selectedCat, setSelectedCat] = useState('cat_food');
  const [limit, setLimit] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async () => {
    const parsed = parseInt(limit.replace(/[.,\s]/g, ''), 10);
    if (isNaN(parsed) || parsed <= 0) {
      setErrorMsg('Vui lòng nhập số tiền hạn mức hợp lệ (> 0).');
      return;
    }
    if (!auth.uid) return;

    setErrorMsg(null);
    await dispatch(
      saveBudget({
        uid: auth.uid,
        budget: {
          id: `bgt_${currentMonth}_${selectedCat}`,
          month: currentMonth,
          categoryId: selectedCat,
          limitAmount: parsed,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      })
    );
    navigation.goBack();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.budget.addTitle} />
        <Card.Content style={styles.form}>
          <Text variant="labelLarge" style={styles.label}>
            {t.transactions.category}:
          </Text>
          <View style={styles.chipGrid}>
            {CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                selected={selectedCat === cat}
                onPress={() => setSelectedCat(cat)}
                style={[styles.chip, selectedCat === cat ? styles.selectedChip : undefined]}
              >
                {t.categories[cat as keyof typeof t.categories] || cat}
              </Chip>
            ))}
          </View>

          <TextInput
            label={t.budget.limitAmount}
            placeholder="3,000,000"
            value={limit}
            onChangeText={(val) => {
              setLimit(val);
              setErrorMsg(null);
            }}
            keyboardType="numeric"
            mode="outlined"
            style={styles.input}
          />
          {errorMsg ? <HelperText type="error">{errorMsg}</HelperText> : null}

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
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  form: {
    gap: spacing.md,
  },
  label: {
    color: colors.onSurface,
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
  input: {
    backgroundColor: colors.surface,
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
