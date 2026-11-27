import React, { useEffect } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity } from 'react-native';
import { Card, Text, Button, Surface, ActivityIndicator } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Bell,
  BellOff,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Receipt,
  Wallet,
  TrendingUp,
  Sparkles,
  Trash2,
  CheckCheck,
} from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useI18n } from '../../../i18n/useI18n';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
} from '../notificationSlice';
import { AppNotification, NotificationType } from '../../../domain/entities/notification';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Notifications'>;

const renderCheckCheckIcon = ({ size, color }: { size: number; color: string }) => (
  <CheckCheck size={size} color={color} />
);

const renderTrashIcon = ({ size, color }: { size: number; color: string }) => (
  <Trash2 size={size} color={color} />
);

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'budget_exceeded':
      return { icon: AlertTriangle, color: colors.error, bg: colors.errorContainer };
    case 'budget_warning':
      return { icon: AlertCircle, color: colors.warning, bg: colors.secondaryContainer };
    case 'receipt_scanned':
      return { icon: Receipt, color: colors.primary, bg: colors.primaryContainer };
    case 'transaction_added':
      return { icon: Wallet, color: colors.secondary, bg: colors.surfaceVariant };
    case 'income_reminder':
      return { icon: TrendingUp, color: colors.primary, bg: colors.primaryContainer };
    case 'ai_insight':
      return { icon: Sparkles, color: colors.tertiary, bg: colors.tertiaryContainer };
    case 'sync_success':
    default:
      return { icon: CheckCircle2, color: colors.success, bg: colors.primaryContainer };
  }
}

function formatRelativeTime(isoString: string, language: 'vi' | 'en'): string {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 2) {
    return language === 'vi' ? 'Vừa xong' : 'Just now';
  }
  if (diffMins < 60) {
    return language === 'vi' ? `${diffMins} phút trước` : `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return language === 'vi' ? `${diffHours} giờ trước` : `${diffHours}h ago`;
  }
  if (diffDays === 1) {
    return language === 'vi' ? 'Hôm qua' : 'Yesterday';
  }
  if (diffDays < 7) {
    return language === 'vi' ? `${diffDays} ngày trước` : `${diffDays}d ago`;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

export const NotificationsScreen: React.FC<Props> = () => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const { items, unreadCount, isLoading } = useAppSelector((state) => state.notifications);
  const selectedMonth = useAppSelector((state) => state.income.selectedMonth);

  useEffect(() => {
    if (auth.uid) {
      dispatch(fetchNotifications({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const handleMarkAllRead = () => {
    if (auth.uid) {
      dispatch(markAllNotificationsRead({ uid: auth.uid }));
    }
  };

  const handleClearAll = () => {
    if (auth.uid) {
      dispatch(clearAllNotifications({ uid: auth.uid }));
    }
  };

  const handleItemPress = (item: AppNotification) => {
    if (!item.isRead && auth.uid) {
      dispatch(markNotificationRead({ uid: auth.uid, notificationId: item.id }));
    }
  };

  const handleDeleteItem = (notificationId: string) => {
    if (auth.uid) {
      dispatch(deleteNotification({ uid: auth.uid, notificationId }));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.headerCard} mode="elevated">
        <Card.Content style={styles.headerRow}>
          <View style={styles.headerIconBox}>
            <Bell size={26} color={colors.primary} />
          </View>
          <View style={styles.headerTextCol}>
            <Text variant="titleMedium" style={styles.headerTitle}>
              {t.notifications.title}
            </Text>
            <Text variant="bodySmall" style={styles.headerSub}>
              {items.length > 0
                ? language === 'vi'
                  ? `${items.length} thông báo (${unreadCount} chưa đọc)`
                  : `${items.length} notifications (${unreadCount} unread)`
                : t.notifications.empty}
            </Text>
          </View>
        </Card.Content>
      </Card>

      {items.length > 0 && (
        <View style={styles.actionRow}>
          {unreadCount > 0 && (
            <Button
              mode="text"
              compact
              onPress={handleMarkAllRead}
              icon={renderCheckCheckIcon}
              textColor={colors.primary}
            >
              {t.notifications.markAllRead}
            </Button>
          )}
          <Button
            mode="text"
            compact
            onPress={handleClearAll}
            icon={renderTrashIcon}
            textColor={colors.error}
            style={styles.clearAllBtn}
          >
            {language === 'vi' ? 'Xóa tất cả' : 'Clear all'}
          </Button>
        </View>
      )}

      {isLoading && items.length === 0 && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {!isLoading && items.length === 0 && (
        <Surface style={styles.emptyCard} elevation={0}>
          <BellOff size={52} color={colors.onSurfaceVariant} />
          <Text variant="titleMedium" style={styles.emptyTitle}>
            {t.notifications.empty}
          </Text>
          <Text variant="bodySmall" style={styles.emptySub}>
            {language === 'vi'
              ? 'Các thông báo chi tiêu, cảnh báo ngân sách và hóa đơn thực tế sẽ tự động hiển thị ở đây.'
              : 'Real-time expense alerts, budget warnings, and scanned receipts will automatically appear here.'}
          </Text>
        </Surface>
      )}

      <View style={styles.list}>
        {items.map((item) => {
          const config = getNotificationIcon(item.type);
          const IconComp = config.icon;

          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              onPress={() => handleItemPress(item)}
            >
              <Surface
                style={[styles.item, !item.isRead ? styles.unreadItem : styles.readItem]}
                elevation={item.isRead ? 0 : 1}
              >
                <View style={[styles.iconBox, { backgroundColor: config.bg }]}>
                  <IconComp size={22} color={config.color} />
                </View>

                <View style={styles.textBox}>
                  <View style={styles.titleRow}>
                    <Text
                      variant="titleSmall"
                      style={[styles.itemTitle, !item.isRead ? styles.unreadTitle : undefined]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text variant="labelSmall" style={styles.timeText}>
                      {formatRelativeTime(item.timestamp, language)}
                    </Text>
                  </View>

                  <Text variant="bodySmall" style={styles.itemMessage}>
                    {item.message}
                  </Text>
                </View>

                <View style={styles.itemActions}>
                  {!item.isRead && <View style={styles.unreadDot} />}
                  <TouchableOpacity
                    onPress={() => handleDeleteItem(item.id)}
                    style={styles.deleteButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel="Xóa thông báo"
                  >
                    <Trash2 size={16} color={colors.onSurfaceVariant} />
                  </TouchableOpacity>
                </View>
              </Surface>
            </TouchableOpacity>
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
    gap: spacing.sm,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerTextCol: {
    flex: 1,
  },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  headerSub: {
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.xs,
  },
  clearAllBtn: {
    marginLeft: 'auto',
  },
  centerContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emptyTitle: {
    fontWeight: '700',
    color: colors.onSurface,
    marginTop: spacing.xs,
  },
  emptySub: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 18,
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
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  unreadItem: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  readItem: {
    opacity: 0.85,
  },
  iconBox: {
    width: 42,
    height: 42,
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
    gap: spacing.xs,
  },
  itemTitle: {
    flex: 1,
    fontWeight: '600',
    color: colors.onSurface,
  },
  unreadTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  timeText: {
    color: colors.onSurfaceVariant,
    fontSize: 11,
  },
  itemMessage: {
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
  itemActions: {
    alignItems: 'center',
    gap: spacing.sm,
    marginLeft: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  deleteButton: {
    padding: 4,
    marginTop: 4,
  },
});
