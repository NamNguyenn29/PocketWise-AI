import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, Surface } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Bell, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'Notifications'>;

export const NotificationsScreen: React.FC<Props> = () => {
  const { t, language } = useI18n();

  const notifications = [
    {
      id: '1',
      title: t.notifications.budgetAlert,
      message:
        language === 'vi'
          ? 'Ngân sách "Ăn uống" của bạn đã đạt 75% hạn mức tháng. Hãy lưu ý chi tiêu trong tuần tới!'
          : 'Food & Dining budget reached 75% of monthly threshold. Keep an eye on expenses!',
      time: '2h trước',
      type: 'warning',
      icon: AlertCircle,
      color: colors.warning,
    },
    {
      id: '2',
      title: t.notifications.syncAlert,
      message:
        language === 'vi'
          ? 'Tất cả 12 giao dịch gần nhất đã được đồng bộ an toàn lên Firebase Realtime Database.'
          : 'All 12 recent transactions synced safely to Firebase Realtime Database.',
      time: '5h trước',
      type: 'success',
      icon: CheckCircle2,
      color: colors.success,
    },
    {
      id: '3',
      title: t.notifications.aiSummary,
      message:
        language === 'vi'
          ? 'Trợ lý AI đã phát hiện bạn tiết kiệm hơn 15% so với tuần trước. Xuất sắc!'
          : 'AI Assistant noticed you saved 15% more than last week. Excellent job!',
      time: '1 ngày trước',
      type: 'ai',
      icon: Sparkles,
      color: colors.primary,
    },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.headerCard} mode="elevated">
        <Card.Content style={styles.headerRow}>
          <Bell size={28} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={styles.headerTitle}>
              {t.notifications.title}
            </Text>
            <Text variant="bodySmall" style={styles.headerSub}>
              {language === 'vi' ? '3 thông báo quan trọng' : '3 important alerts'}
            </Text>
          </View>
        </Card.Content>
      </Card>

      <View style={styles.list}>
        {notifications.map((item) => {
          const IconComp = item.icon;
          return (
            <Surface key={item.id} style={styles.item} elevation={1}>
              <View style={[styles.iconBox, { backgroundColor: colors.surfaceVariant }]}>
                <IconComp size={22} color={item.color} />
              </View>
              <View style={styles.textBox}>
                <View style={styles.titleRow}>
                  <Text variant="titleSmall" style={styles.itemTitle}>
                    {item.title}
                  </Text>
                  <Text variant="labelSmall" style={styles.timeText}>
                    {item.time}
                  </Text>
                </View>
                <Text variant="bodySmall" style={styles.itemMessage}>
                  {item.message}
                </Text>
              </View>
            </Surface>
          );
        })}
      </View>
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
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  headerSub: {
    color: colors.onSurfaceVariant,
  },
  list: {
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  textBox: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  timeText: {
    color: colors.onSurfaceVariant,
  },
  itemMessage: {
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
});
