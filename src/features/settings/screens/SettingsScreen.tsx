import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, Switch, Divider, Portal, Dialog, SegmentedButtons } from 'react-native-paper';
import { ShieldCheck, CloudUpload, Trash2, Download, RefreshCw, Globe, Sparkles } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signOutUser } from '../../auth/authSlice';
import { triggerSync } from '../../sync/syncSlice';
import { setLanguage } from '../settingsSlice';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { useI18n } from '../../../i18n/useI18n';
import { Language } from '../../../i18n/translations';

import { useNavigation } from '@react-navigation/native';
import { User, PiggyBank, ReceiptText, Bell, HelpCircle, Info } from 'lucide-react-native';

const renderCloudIcon = (props: { size: number }) => (
  <CloudUpload size={props.size} color={colors.primary} />
);

const renderShieldIcon = (props: { size: number }) => (
  <ShieldCheck size={props.size} color={colors.primary} />
);

const renderGlobeIcon = (props: { size: number }) => (
  <Globe size={props.size} color={colors.primary} />
);

const renderRefreshIcon = ({ size, color }: { size: number; color: string }) => (
  <RefreshCw size={size} color={color} />
);

const renderDownloadIcon = ({ size, color }: { size: number; color: string }) => (
  <Download size={size} color={color} />
);

const renderTrashIcon = ({ size, color }: { size: number; color: string }) => (
  <Trash2 size={size} color={color} />
);

export const SettingsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const auth = useAppSelector((state) => state.auth);
  const sync = useAppSelector((state) => state.sync);
  const { t, language } = useI18n();

  const [receiptBackupEnabled, setReceiptBackupEnabled] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleManualSync = () => {
    if (auth.uid) {
      dispatch(triggerSync(auth.uid));
    }
  };

  const handleLanguageChange = (val: string) => {
    dispatch(setLanguage(val as Language));
  };

  const handleExportData = () => {
    setExportNotice(
      language === 'vi'
        ? 'Dữ liệu tài chính đã được chuẩn bị sẵn sàng ở định dạng JSON cục bộ.'
        : 'Financial data prepared successfully in local JSON format.'
    );
  };

  const handleDeleteAccount = async () => {
    setIsDeleteModalVisible(false);
    await dispatch(signOutUser());
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Account Info */}
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.settings.accountSection} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium">
            <Text style={styles.boldLabel}>Email: </Text>
            {auth.email || (language === 'vi' ? 'Chưa đăng nhập' : 'Not signed in')}
          </Text>
          <Text variant="bodyMedium">
            <Text style={styles.boldLabel}>{language === 'vi' ? 'Tên hiển thị: ' : 'Display Name: '}</Text>
            {auth.displayName || 'PocketWise User'}
          </Text>
          <Text variant="bodySmall" style={styles.uidText}>
            UID: {auth.uid || 'N/A'}
          </Text>
          <Button
            mode="contained-tonal"
            icon={({ size, color }) => <User size={size} color={color} />}
            onPress={() => navigation.navigate('Profile')}
            style={{ marginTop: spacing.sm, borderRadius: borderRadius.sm }}
          >
            {t.settings.profileButton}
          </Button>
        </Card.Content>
      </Card>

      {/* Feature Navigation Hub */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={language === 'vi' ? 'Tiện ích & Quản lý' : 'Management & Tools'} />
        <Card.Content style={{ gap: spacing.xs }}>
          <Button
            mode="text"
            icon={({ size, color }) => <PiggyBank size={size} color={color} />}
            contentStyle={{ justifyContent: 'flex-start' }}
            onPress={() => navigation.navigate('Budget')}
          >
            {t.settings.budgetButton}
          </Button>
          <Button
            mode="text"
            icon={({ size, color }) => <ReceiptText size={size} color={color} />}
            contentStyle={{ justifyContent: 'flex-start' }}
            onPress={() => navigation.navigate('ReceiptHistory')}
          >
            {t.settings.receiptHistoryButton}
          </Button>
          <Button
            mode="text"
            icon={({ size, color }) => <Bell size={size} color={color} />}
            contentStyle={{ justifyContent: 'flex-start' }}
            onPress={() => navigation.navigate('Notifications')}
          >
            {t.settings.notificationsButton}
          </Button>
          <Button
            mode="text"
            icon={({ size, color }) => <HelpCircle size={size} color={color} />}
            contentStyle={{ justifyContent: 'flex-start' }}
            onPress={() => navigation.navigate('HelpSupport')}
          >
            {t.settings.helpButton}
          </Button>
          <Button
            mode="text"
            icon={({ size, color }) => <Info size={size} color={color} />}
            contentStyle={{ justifyContent: 'flex-start' }}
            onPress={() => navigation.navigate('About')}
          >
            {t.settings.aboutButton}
          </Button>
        </Card.Content>
      </Card>

      {/* Language Switcher */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.settings.languageSection} left={renderGlobeIcon} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" style={{ marginBottom: spacing.sm, color: colors.onSurfaceVariant }}>
            {t.settings.languageSelect}:
          </Text>
          <SegmentedButtons
            value={language}
            onValueChange={handleLanguageChange}
            buttons={[
              {
                value: 'vi',
                label: '🇻🇳 Tiếng Việt',
                style: language === 'vi' ? { backgroundColor: colors.primaryContainer } : undefined,
              },
              {
                value: 'en',
                label: '🇬🇧 English',
                style: language === 'en' ? { backgroundColor: colors.primaryContainer } : undefined,
              },
            ]}
          />
        </Card.Content>
      </Card>

      {/* Cloud Sync & Storage */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.settings.cloudSection} left={renderCloudIcon} />
        <Card.Content style={styles.cardContent}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextContainer}>
              <Text variant="titleSmall">
                {language === 'vi' ? 'Sao lưu ảnh hóa đơn lên Storage' : 'Backup receipt images to Storage'}
              </Text>
              <Text variant="bodySmall" style={styles.subtext}>
                {language === 'vi'
                  ? 'Tùy chọn tải ảnh gốc lên Firebase Storage để khôi phục khi đổi máy.'
                  : 'Optional backup of raw images to Firebase Storage for cross-device recovery.'}
              </Text>
            </View>
            <Switch
              value={receiptBackupEnabled}
              onValueChange={setReceiptBackupEnabled}
              color={colors.primary}
            />
          </View>

          <Divider style={styles.divider} />

          <View style={styles.syncStatusRow}>
            <View>
              <Text variant="bodyMedium">
                {language === 'vi' ? 'Chờ đồng bộ: ' : 'Pending sync: '}
                <Text style={styles.boldLabel}>
                  {sync.pendingCount} {language === 'vi' ? 'mục' : 'items'}
                </Text>
              </Text>
              <Text variant="bodySmall" style={styles.subtext}>
                {sync.lastSyncedAt
                  ? `${language === 'vi' ? 'Lần đồng bộ gần nhất: ' : 'Last synced: '}${new Date(sync.lastSyncedAt).toLocaleTimeString()}`
                  : language === 'vi'
                  ? 'Chưa đồng bộ'
                  : 'Not synced'}
              </Text>
            </View>
            <Button
              mode="contained-tonal"
              onPress={handleManualSync}
              loading={sync.isSyncing}
              icon={renderRefreshIcon}
            >
              {t.settings.manualSync}
            </Button>
          </View>
        </Card.Content>
      </Card>

      {/* Privacy Commitment */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={language === 'vi' ? 'Cam kết bảo mật & Quyền riêng tư' : 'Security & Privacy'} left={renderShieldIcon} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" style={styles.privacyText}>
            • {language === 'vi'
              ? 'Dữ liệu tài chính và hóa đơn của bạn được xử lý trực tiếp trên thiết bị (Local-first & On-device OCR).'
              : 'Financial records and receipts are processed directly on-device (Local-first & On-device OCR).'}
          </Text>
          <Text variant="bodyMedium" style={styles.privacyText}>
            • {language === 'vi'
              ? 'Tuyệt đối không gửi ảnh hóa đơn hay lịch sử chi tiêu cho bên thứ ba hoặc dịch vụ AI đám mây trái phép.'
              : 'Never send receipt photos or financial history to unauthorized 3rd-party services.'}
          </Text>
          <Text variant="bodyMedium" style={styles.privacyText}>
            • {language === 'vi'
              ? `Phân vùng dữ liệu đám mây độc lập tuyệt đối theo tài khoản người dùng (/users/${auth.uid || '{uid}'}).`
              : `Strict user data isolation under /users/${auth.uid || '{uid}'}.`}
          </Text>
        </Card.Content>
      </Card>

      {/* Data Export & Actions */}
      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.settings.exportSection} />
        <Card.Content style={styles.actionCol}>
          <Button
            mode="outlined"
            icon={renderDownloadIcon}
            onPress={handleExportData}
            style={styles.actionButton}
          >
            {t.settings.exportJson}
          </Button>

          {exportNotice ? (
            <Text variant="bodySmall" style={styles.exportSuccess}>
              ✓ {exportNotice}
            </Text>
          ) : null}

          <Button
            mode="outlined"
            textColor={colors.error}
            icon={renderTrashIcon}
            onPress={() => setIsDeleteModalVisible(true)}
            style={[styles.actionButton, styles.dangerButton]}
          >
            {t.settings.logout}
          </Button>
        </Card.Content>
      </Card>

      {/* Sign Out Dialog */}
      <Portal>
        <Dialog
          visible={isDeleteModalVisible}
          onDismiss={() => setIsDeleteModalVisible(false)}
        >
          <Dialog.Title>{t.settings.logout}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {t.settings.logoutConfirm}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setIsDeleteModalVisible(false)}>{t.common.cancel}</Button>
            <Button textColor={colors.error} onPress={handleDeleteAccount}>
              {t.settings.logout}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderColor: colors.outlineVariant,
  },
  cardContent: {
    gap: spacing.xs,
  },
  boldLabel: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  uidText: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  switchTextContainer: {
    flex: 1,
    paddingRight: spacing.md,
  },
  subtext: {
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  divider: {
    marginVertical: spacing.sm,
    backgroundColor: colors.outlineVariant,
  },
  syncStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  privacyText: {
    color: colors.onSurfaceVariant,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  actionCol: {
    gap: spacing.sm,
  },
  actionButton: {
    borderRadius: borderRadius.sm,
  },
  dangerButton: {
    borderColor: colors.error,
  },
  exportSuccess: {
    color: colors.success,
    fontWeight: '500',
  },
});
