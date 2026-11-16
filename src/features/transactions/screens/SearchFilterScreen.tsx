import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, Chip, SegmentedButtons } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch } from '../../../app/store';
import { setFilterType, setFilterCategory, setSearchKeyword } from '../transactionSlice';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Filter, RotateCcw, Check } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'SearchFilter'>;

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

export const SearchFilterScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t } = useI18n();

  const [keyword, setKeyword] = useState('');
  const [type, setType] = useState<'all' | 'expense' | 'income'>('all');
  const [selectedCat, setSelectedCat] = useState<string | null>(null);

  const handleApply = () => {
    dispatch(setSearchKeyword(keyword.trim()));
    dispatch(setFilterType(type));
    dispatch(setFilterCategory(selectedCat));
    navigation.goBack();
  };

  const handleReset = () => {
    setKeyword('');
    setType('all');
    setSelectedCat(null);
    dispatch(setSearchKeyword(''));
    dispatch(setFilterType('all'));
    dispatch(setFilterCategory(null));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.common.filter} />
        <Card.Content style={styles.form}>
          {/* Keyword Search */}
          <TextInput
            label={t.common.search}
            placeholder={t.transactions.searchPlaceholder}
            value={keyword}
            onChangeText={setKeyword}
            mode="outlined"
            style={styles.input}
          />

          {/* Type Filter */}
          <Text variant="labelLarge" style={styles.sectionLabel}>
            {t.transactions.type}:
          </Text>
          <SegmentedButtons
            value={type}
            onValueChange={(val) => setType(val as 'all' | 'expense' | 'income')}
            buttons={[
              { value: 'all', label: t.common.all },
              { value: 'expense', label: t.transactions.filterExpense },
              { value: 'income', label: t.transactions.filterIncome },
            ]}
          />

          {/* Category Filter */}
          <Text variant="labelLarge" style={styles.sectionLabel}>
            {t.transactions.category}:
          </Text>
          <View style={styles.chipGrid}>
            <Chip
              selected={selectedCat === null}
              onPress={() => setSelectedCat(null)}
              style={[styles.chip, selectedCat === null ? styles.selectedChip : undefined]}
            >
              {t.common.all}
            </Chip>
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

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <Button
              mode="contained"
              icon={({ size, color }) => <Check size={size} color={color} />}
              onPress={handleApply}
              style={styles.applyBtn}
            >
              {t.common.apply}
            </Button>
            <Button
              mode="outlined"
              icon={({ size, color }) => <RotateCcw size={size} color={color} />}
              onPress={handleReset}
              style={styles.resetBtn}
            >
              {t.common.reset}
            </Button>
          </View>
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
  input: {
    backgroundColor: colors.surface,
  },
  sectionLabel: {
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
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  applyBtn: {
    flex: 2,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  resetBtn: {
    flex: 1,
    borderRadius: borderRadius.md,
  },
});
