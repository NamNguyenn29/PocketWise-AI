import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { Text, Badge } from 'react-native-paper';
import { Bell, Globe } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { setLanguage } from '../../features/settings/settingsSlice';
import { useI18n } from '../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../theme/tokens';

export const HeaderRightActions: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const { language } = useI18n();
  const unreadCount = useAppSelector((state) => state.notifications?.unreadCount || 0);

  const handleToggleLanguage = () => {
    const nextLang = language === 'vi' ? 'en' : 'vi';
    dispatch(setLanguage(nextLang));
  };

  const handleOpenNotifications = () => {
    navigation.navigate('Notifications');
  };

  return (
    <View style={styles.container}>
      {/* Language Switcher Pill */}
      <TouchableOpacity
        onPress={handleToggleLanguage}
        style={styles.langButton}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Ngôn ngữ: ${language.toUpperCase()}`}
      >
        <Globe size={15} color={colors.primary} />
        <Text variant="labelSmall" style={styles.langText}>
          {language.toUpperCase()}
        </Text>
      </TouchableOpacity>

      {/* Notification Bell Icon */}
      <TouchableOpacity
        onPress={handleOpenNotifications}
        style={styles.bellButton}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Thông báo"
      >
        <Bell size={22} color={colors.onSurface} />
        {unreadCount > 0 && (
          <Badge style={styles.badge} size={18}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Badge>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginRight: spacing.sm,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryContainer,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  langText: {
    fontWeight: '700',
    color: colors.onPrimaryContainer,
    fontSize: 12,
  },
  bellButton: {
    padding: 6,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.error,
    color: colors.onError,
    fontWeight: '700',
    fontSize: 10,
  },
});
