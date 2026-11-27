import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, Avatar, Surface, Divider } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Award, Calendar, Receipt, Edit2 } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../app/store';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Profile'>;

const renderEditIcon = ({ size, color }: { size: number; color: string }) => (
  <Edit2 size={size} color={color} />
);

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);

  const activeTxs = transactions.filter((tx) => !tx.deletedAt);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.bannerCard} mode="elevated">
        <Card.Content style={styles.avatarRow}>
          <Avatar.Text
            size={72}
            label={(auth.displayName || auth.email || 'PW').substring(0, 2).toUpperCase()}
            style={styles.avatar}
            color={colors.onPrimary}
          />
          <View style={styles.userInfo}>
            <Text variant="titleLarge" style={styles.userName}>
              {auth.displayName || 'PocketWise Member'}
            </Text>
            <Text variant="bodyMedium" style={styles.userEmail}>
              {auth.email || 'user@pocketwise.ai'}
            </Text>
            <View style={styles.tierBadge}>
              <Award size={14} color={colors.secondary} />
              <Text variant="labelSmall" style={styles.tierText}>
                {t.profile.memberPremium}
              </Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      <View style={styles.statsRow}>
        <Surface style={styles.statBox} elevation={1}>
          <Receipt size={22} color={colors.primary} />
          <Text variant="titleMedium" style={styles.statNumber}>
            {activeTxs.length}
          </Text>
          <Text variant="bodySmall" style={styles.statLabel}>
            {t.profile.totalTransactions}
          </Text>
        </Surface>

        <Surface style={styles.statBox} elevation={1}>
          <Calendar size={22} color={colors.primary} />
          <Text variant="titleMedium" style={styles.statNumber}>
            {auth.profile?.createdAt ? auth.profile.createdAt.substring(0, 7) : '2026-11'}
          </Text>
          <Text variant="bodySmall" style={styles.statLabel}>
            {t.profile.registeredDate}
          </Text>
        </Surface>
      </View>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.profile.title} />
        <Card.Content style={styles.cardContent}>
          <View style={styles.infoRow}>
            <Text variant="bodyMedium" style={styles.label}>
              {t.profile.displayName}
            </Text>
            <Text variant="bodyMedium" style={styles.value}>
              {auth.displayName || 'N/A'}
            </Text>
          </View>
          <Divider style={styles.divider} />
          <View style={styles.infoRow}>
            <Text variant="bodyMedium" style={styles.label}>
              {t.profile.email}
            </Text>
            <Text variant="bodyMedium" style={styles.value}>
              {auth.email || 'N/A'}
            </Text>
          </View>
          {auth.profile?.phoneNumber ? (
            <>
              <Divider style={styles.divider} />
              <View style={styles.infoRow}>
                <Text variant="bodyMedium" style={styles.label}>
                  {language === 'vi' ? 'Số điện thoại' : 'Phone'}
                </Text>
                <Text variant="bodyMedium" style={styles.value}>
                  {auth.profile.phoneNumber}
                </Text>
              </View>
            </>
          ) : null}
          <Divider style={styles.divider} />
          <View style={styles.infoRow}>
            <Text variant="bodyMedium" style={styles.label}>
              UID
            </Text>
            <Text variant="bodySmall" style={styles.uidValue}>
              {auth.uid || 'N/A'}
            </Text>
          </View>
          <Divider style={styles.divider} />
          <View style={styles.infoRow}>
            <Text variant="bodyMedium" style={styles.label}>
              {language === 'vi' ? 'Tiền tệ mặc định' : 'Default Currency'}
            </Text>
            <Text variant="bodyMedium" style={styles.value}>
              VND (₫)
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        icon={renderEditIcon}
        onPress={() => navigation.navigate('EditProfile')}
        style={styles.editButton}
        contentStyle={styles.buttonContent}
      >
        {t.profile.editTitle}
      </Button>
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
  bannerCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderColor: colors.outlineVariant,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    backgroundColor: colors.primary,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  userEmail: {
    color: colors.onSurfaceVariant,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryContainer,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  tierText: {
    color: colors.onSecondaryContainer,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statNumber: {
    fontWeight: '700',
    color: colors.onSurface,
    marginTop: 4,
  },
  statLabel: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderColor: colors.outlineVariant,
  },
  cardContent: {
    gap: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: colors.onSurfaceVariant,
  },
  value: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  uidValue: {
    color: colors.onSurfaceVariant,
    maxWidth: '60%',
  },
  divider: {
    backgroundColor: colors.outlineVariant,
  },
  editButton: {
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
  },
  buttonContent: {
    paddingVertical: spacing.xs,
  },
});
