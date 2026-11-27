import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Chip } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Info, Cpu, Sparkles } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'About'>;

const TECH_STACK = [
  'React Native 0.88',
  'TypeScript',
  'Firebase Auth',
  'Firebase RTDB',
  'AsyncStorage Local-First',
  'Google ML Kit OCR',
  'Qwen 2.5 SLM (llama.rn)',
  'Redux Toolkit',
  'React Native Paper',
  'Lucide Icons',
];

const renderCpuIcon = ({ size }: { size: number }) => <Cpu size={size} color={colors.primary} />;
const renderInfoIcon = ({ size }: { size: number }) => <Info size={size} color={colors.primary} />;

export const AboutScreen: React.FC<Props> = () => {
  const { t, language } = useI18n();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.heroCard} mode="elevated">
        <Card.Content style={styles.heroContent}>
          <View style={styles.iconCircle}>
            <Sparkles size={36} color={colors.primary} />
          </View>
          <Text variant="headlineSmall" style={styles.appName}>
            PocketWise AI
          </Text>
          <Text variant="labelMedium" style={styles.versionText}>
            Version 1.0.0 (Build 2026.11)
          </Text>
          <Text variant="bodyMedium" style={styles.appDesc}>
            {t.about.desc}
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.about.techStack} left={renderCpuIcon} />
        <Card.Content>
          <View style={styles.chipGrid}>
            {TECH_STACK.map((tech) => (
              <Chip key={tech} style={styles.chip} textStyle={styles.chipText}>
                {tech}
              </Chip>
            ))}
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title
          title={language === 'vi' ? 'Tiêu chí đồ án đạt được' : 'Project Requirements Met'}
          left={renderInfoIcon}
        />
        <Card.Content style={styles.checklist}>
          <Text variant="bodyMedium" style={styles.checkItem}>
            ✓ Hơn 20 màn hình hoàn chỉnh (23+ Screens).
          </Text>
          <Text variant="bodyMedium" style={styles.checkItem}>
            ✓ Lưu trữ cục bộ bền vững & đồng bộ hai chiều với Firebase Realtime Database.
          </Text>
          <Text variant="bodyMedium" style={styles.checkItem}>
            ✓ Tích hợp 2 tính năng AI: Google ML Kit OCR on-device & Trợ lý tài chính phân tích bất thường.
          </Text>
          <Text variant="bodyMedium" style={styles.checkItem}>
            ✓ Hỗ trợ song ngữ Tiếng Việt & English linh hoạt.
          </Text>
          <Text variant="bodyMedium" style={styles.checkItem}>
            ✓ Kiến trúc Offline-first an toàn, bảo mật dữ liệu tuyệt đối theo /users/{'{uid}'}.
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
    paddingBottom: spacing.xxl,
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
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  appName: {
    fontWeight: '800',
    color: colors.primary,
  },
  versionText: {
    color: colors.onSurfaceVariant,
  },
  appDesc: {
    textAlign: 'center',
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    backgroundColor: colors.primaryContainer,
  },
  chipText: {
    color: colors.onPrimaryContainer,
    fontWeight: '600',
  },
  checklist: {
    gap: spacing.xs,
  },
  checkItem: {
    color: colors.onSurface,
    lineHeight: 22,
  },
});
