import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Divider } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HelpCircle, Mail } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'HelpSupport'>;

const renderHelpIcon = ({ size }: { size: number }) => (
  <HelpCircle size={size} color={colors.primary} />
);

const renderMailIcon = ({ size }: { size: number }) => (
  <Mail size={size} color={colors.primary} />
);

export const HelpSupportScreen: React.FC<Props> = () => {
  const { t } = useI18n();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.help.faqTitle} left={renderHelpIcon} />
        <Card.Content style={styles.faqList}>
          <View style={styles.faqItem}>
            <Text variant="titleSmall" style={styles.question}>
              Q: {t.help.q1}
            </Text>
            <Text variant="bodyMedium" style={styles.answer}>
              A: {t.help.a1}
            </Text>
          </View>

          <Divider style={styles.divider} />

          <View style={styles.faqItem}>
            <Text variant="titleSmall" style={styles.question}>
              Q: {t.help.q2}
            </Text>
            <Text variant="bodyMedium" style={styles.answer}>
              A: {t.help.a2}
            </Text>
          </View>

          <Divider style={styles.divider} />

          <View style={styles.faqItem}>
            <Text variant="titleSmall" style={styles.question}>
              Q: {t.help.q3}
            </Text>
            <Text variant="bodyMedium" style={styles.answer}>
              A: {t.help.a3}
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.help.contactTitle} left={renderMailIcon} />
        <Card.Content style={styles.contactContent}>
          <Text variant="bodyMedium" style={styles.contactText}>
            Email hỗ trợ: <Text style={styles.bold}>support@pocketwise.ai</Text>
          </Text>
          <Text variant="bodyMedium" style={styles.contactText}>
            GitHub Project: <Text style={styles.bold}>https://github.com/pocketwise/app</Text>
          </Text>
          <Text variant="bodySmall" style={styles.subtext}>
            Phục vụ đồ án môn học Lập trình Di động Nâng cao (Advanced Mobile Programming).
          </Text>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  faqList: {
    gap: spacing.sm,
  },
  faqItem: {
    gap: 4,
  },
  question: {
    fontWeight: '700',
    color: colors.primary,
  },
  answer: {
    color: colors.onSurfaceVariant,
    lineHeight: 20,
  },
  divider: {
    backgroundColor: colors.outlineVariant,
    marginVertical: spacing.xs,
  },
  contactContent: {
    gap: spacing.xs,
  },
  contactText: {
    color: colors.onSurface,
  },
  bold: {
    fontWeight: '600',
    color: colors.primary,
  },
  subtext: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
});
