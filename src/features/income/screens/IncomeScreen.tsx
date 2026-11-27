import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, HelperText, Surface, Chip } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TrendingUp, Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { updateMonthlyIncome, fetchMonthlyIncome, setSelectedMonth } from '../incomeSlice';
import { formatVND } from '../../../shared/utils/currency';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Income'>;

const renderChevronLeftIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronLeft size={size} color={color} />
);

const renderChevronRightIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronRight size={size} color={color} />
);

const renderCheckIcon = ({ size, color }: { size: number; color: string }) => (
  <Check size={size} color={color} />
);

export const IncomeScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);
  const transactions = useAppSelector((state) => state.transactions.items);

  const [fixedAmount, setFixedAmount] = useState(
    currentMonthIncome?.amount ? String(currentMonthIncome.amount) : ''
  );
  const [variableAmount, setVariableAmount] = useState(
    currentMonthIncome?.otherIncome ? String(currentMonthIncome.otherIncome) : ''
  );
  const [success, setSuccess] = useState(false);

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const prevMonthNum = month === 1 ? 12 : month - 1;
  const prevYearNum = month === 1 ? year - 1 : year;
  const prevMonthString = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;

  const nextMonthNum = month === 12 ? 1 : month + 1;
  const nextYearNum = month === 12 ? year + 1 : year;
  const nextMonthString = `${nextYearNum}-${String(nextMonthNum).padStart(2, '0')}`;

  const availableMonths = Array.from(
    new Set([
      selectedMonth,
      ...transactions
        .filter((tr) => !tr.deletedAt)
        .map((tr) => tr.transactionDate.substring(0, 7)),
    ])
  )
    .sort()
    .reverse();

  useEffect(() => {
    if (auth.uid) {
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  useEffect(() => {
    if (currentMonthIncome) {
      setFixedAmount(currentMonthIncome.amount ? String(currentMonthIncome.amount) : '');
      setVariableAmount(currentMonthIncome.otherIncome ? String(currentMonthIncome.otherIncome) : '');
    } else {
      setFixedAmount('');
      setVariableAmount('');
    }
    setSuccess(false);
  }, [currentMonthIncome, selectedMonth]);

  const handleMonthChange = (m: string) => {
    dispatch(setSelectedMonth(m));
  };

  const handleSave = async () => {
    if (!auth.uid) {
      return;
    }
    const fixed = parseInt(fixedAmount.replace(/[.,\s]/g, ''), 10) || 0;
    const variable = parseInt(variableAmount.replace(/[.,\s]/g, ''), 10) || 0;

    await dispatch(
      updateMonthlyIncome({
        uid: auth.uid,
        income: {
          id: selectedMonth,
          amount: fixed,
          otherIncome: variable > 0 ? variable : undefined,
          createdAt: currentMonthIncome?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      })
    );
    setSuccess(true);
    setTimeout(() => {
      navigation.goBack();
    }, 800);
  };

  const parsedFixed = parseInt(fixedAmount.replace(/[.,\s]/g, ''), 10) || 0;
  const parsedVariable = parseInt(variableAmount.replace(/[.,\s]/g, ''), 10) || 0;
  const total = parsedFixed + parsedVariable;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Surface style={styles.monthNav} elevation={1}>
        <Button
          mode="text"
          compact
          onPress={() => handleMonthChange(prevMonthString)}
          icon={renderChevronLeftIcon}
        >
          {prevMonthString}
        </Button>
        <Text variant="titleMedium" style={styles.monthNavTitle}>
          Tháng {selectedMonth}
        </Text>
        <Button
          mode="text"
          compact
          onPress={() => handleMonthChange(nextMonthString)}
          contentStyle={styles.reverseRow}
          icon={renderChevronRightIcon}
        >
          {nextMonthString}
        </Button>
      </Surface>

      {availableMonths.length > 1 && (
        <View style={styles.monthsPillRow}>
          <Text variant="bodySmall" style={styles.monthsPillLabel}>
            {language === 'vi' ? 'Chọn nhanh tháng:' : 'Select Month:'}
          </Text>
          <View style={styles.monthsPillList}>
            {availableMonths.map((m) => (
              <Chip
                key={m}
                selected={m === selectedMonth}
                onPress={() => handleMonthChange(m)}
                style={[styles.monthChip, m === selectedMonth ? styles.monthChipActive : undefined]}
              >
                {m}
              </Chip>
            ))}
          </View>
        </View>
      )}

      <Card style={styles.heroCard} mode="elevated">
        <Card.Content style={styles.heroContent}>
          <TrendingUp size={32} color={colors.primary} />
          <Text variant="titleMedium" style={styles.heroTitle}>
            {language === 'vi' ? 'Tổng thu nhập tháng ' : 'Total Monthly Income '}({selectedMonth})
          </Text>
          <Text variant="displaySmall" style={styles.heroAmount}>
            {formatVND(total)}
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={language === 'vi' ? 'Thiết lập nguồn thu nhập' : 'Income Streams'} />
        <Card.Content style={styles.form}>
          <View>
            <TextInput
              label={language === 'vi' ? 'Lương cố định (VNĐ)' : 'Fixed Salary (VND)'}
              placeholder="15000000"
              value={fixedAmount}
              onChangeText={(val) => {
                setFixedAmount(val);
                setSuccess(false);
              }}
              keyboardType="numeric"
              mode="outlined"
              style={styles.input}
            />
            {parsedFixed > 0 && (
              <HelperText type="info" style={styles.previewText}>
                ≈ {formatVND(parsedFixed)}
              </HelperText>
            )}
          </View>

          <View>
            <TextInput
              label={
                language === 'vi'
                  ? 'Thu nhập phụ / Thưởng / Đầu tư (VNĐ)'
                  : 'Freelance / Bonus / Investment (VND)'
              }
              placeholder="3000000"
              value={variableAmount}
              onChangeText={(val) => {
                setVariableAmount(val);
                setSuccess(false);
              }}
              keyboardType="numeric"
              mode="outlined"
              style={styles.input}
            />
            {parsedVariable > 0 && (
              <HelperText type="info" style={styles.previewText}>
                ≈ {formatVND(parsedVariable)}
              </HelperText>
            )}
          </View>

          {success && (
            <HelperText type="info" style={styles.successText}>
              ✓ {t.common.success}!
            </HelperText>
          )}

          <Button
            mode="contained"
            icon={renderCheckIcon}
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
    gap: spacing.md,
  },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.xs,
    borderRadius: borderRadius.md,
  },
  reverseRow: {
    flexDirection: 'row-reverse',
  },
  monthNavTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  monthsPillRow: {
    gap: spacing.xs,
  },
  monthsPillLabel: {
    color: colors.onSurfaceVariant,
  },
  monthsPillList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  monthChip: {
    backgroundColor: colors.surfaceVariant,
  },
  monthChipActive: {
    backgroundColor: colors.primaryContainer,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  heroContent: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
  heroTitle: {
    color: colors.onSurfaceVariant,
  },
  heroAmount: {
    fontWeight: '800',
    color: colors.primary,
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
  previewText: {
    color: colors.primary,
    fontWeight: '600',
    paddingHorizontal: 0,
    marginTop: 2,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  btnContent: {
    paddingVertical: spacing.xs,
  },
  successText: {
    color: colors.success,
    fontWeight: '600',
    textAlign: 'center',
  },
});
