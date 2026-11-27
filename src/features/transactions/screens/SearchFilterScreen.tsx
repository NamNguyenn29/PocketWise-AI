import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, Chip, SegmentedButtons } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RotateCcw, Check } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { setFilterType, setFilterCategory, setSearchKeyword } from '../transactionSlice';
import { DEFAULT_CATEGORIES, getCategoryDisplayName } from '../../../domain/constants/categories';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'SearchFilter'>;

const renderCheckIcon = ({ size, color }: { size: number; color: string }) => (
  <Check size={size} color={color} />
);

const renderResetIcon = ({ size, color }: { size: number; color: string }) => (
  <RotateCcw size={size} color={color} />
);

export const SearchFilterScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t } = useI18n();
  const currentFilters = useAppSelector((state) => state.transactions);

  const [keyword, setKeyword] = useState(currentFilters.searchKeyword);
  const [type, setType] = useState<'all' | 'expense' | 'income'>(currentFilters.filterType);
  const [selectedCat, setSelectedCat] = useState<string | null>(currentFilters.filterCategory);

  const visibleCategories = DEFAULT_CATEGORIES.filter((c) => type === 'all' || c.type === type);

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
          <TextInput
            label={t.common.search}
            placeholder={t.transactions.searchPlaceholder}
            value={keyword}
            onChangeText={setKeyword}
            mode="outlined"
            style={styles.input}
          />

          <Text variant="labelLarge" style={styles.sectionLabel}>
            {t.transactions.type}:
          </Text>
          <SegmentedButtons
            value={type}
            onValueChange={(val) => {
              const nextType = val as 'all' | 'expense' | 'income';
              setType(nextType);
              if (nextType !== 'all' && selectedCat) {
                const found = DEFAULT_CATEGORIES.find((c) => c.id === selectedCat);
                if (found && found.type !== nextType) {
                  setSelectedCat(null);
                }
              }
            }}
            buttons={[
              { value: 'all', label: t.common.all },
              { value: 'expense', label: t.transactions.filterExpense },
              { value: 'income', label: t.transactions.filterIncome },
            ]}
          />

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
            {visibleCategories.map((cat) => (
              <Chip
                key={cat.id}
                selected={selectedCat === cat.id}
                onPress={() => setSelectedCat(cat.id)}
                style={[styles.chip, selectedCat === cat.id ? styles.selectedChip : undefined]}
              >
                {getCategoryDisplayName(cat.id, t.categories)}
              </Chip>
            ))}
          </View>

          <View style={styles.actionRow}>
            <Button
              mode="contained"
              icon={renderCheckIcon}
              onPress={handleApply}
              style={styles.applyBtn}
            >
              {t.common.apply}
            </Button>
            <Button
              mode="outlined"
              icon={renderResetIcon}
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
