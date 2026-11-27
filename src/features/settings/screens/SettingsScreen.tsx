import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import {
  Card,
  Text,
  Button,
  Switch,
  Divider,
  Portal,
  Dialog,
  SegmentedButtons,
  TextInput,
  Chip,
} from 'react-native-paper';
import {
  ShieldCheck,
  CloudUpload,
  Trash2,
  RefreshCw,
  Globe,
  Sparkles,
  Cpu,
  User,
  PiggyBank,
  ReceiptText,
  Bell,
  HelpCircle,
  Info,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signOutUser } from '../../auth/authSlice';
import { triggerSync } from '../../sync/syncSlice';
import { setLanguage, setReceiptBackupEnabled } from '../settingsSlice';
import {
  enableQwenOnDeviceModel,
  setReceiptExtractor,
} from '../../../data/repositories/receipt.factory';
import { QwenLlamaExtractor } from '../../../ai/extraction/qwenLlamaExtractor';
import { QwenChatService } from '../../../ai/assistant/qwenChatService';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { useI18n } from '../../../i18n/useI18n';
import { Language } from '../../../i18n/translations';

const renderCloudIcon = (props: { size: number }) => (
  <CloudUpload size={props.size} color={colors.primary} />
);

const renderShieldIcon = (props: { size: number }) => (
  <ShieldCheck size={props.size} color={colors.primary} />
);

const renderGlobeIcon = (props: { size: number }) => (
  <Globe size={props.size} color={colors.primary} />
);

const renderCpuIcon = (props: { size: number }) => (
  <Cpu size={props.size} color={colors.primary} />
);

const renderSparklesIcon = ({ size }: { size: number }) => (
  <Sparkles size={size} color={colors.primary} />
);

const renderUserIcon = ({ size, color }: { size: number; color: string }) => (
  <User size={size} color={color} />
);

const renderBudgetIcon = ({ size, color }: { size: number; color: string }) => (
  <PiggyBank size={size} color={color} />
);

const renderReceiptIcon = ({ size, color }: { size: number; color: string }) => (
  <ReceiptText size={size} color={color} />
);

const renderBellIcon = ({ size, color }: { size: number; color: string }) => (
  <Bell size={size} color={color} />
);

const renderHelpIcon = ({ size, color }: { size: number; color: string }) => (
  <HelpCircle size={size} color={color} />
);

const renderInfoIcon = ({ size, color }: { size: number; color: string }) => (
  <Info size={size} color={color} />
);

const renderRefreshIcon = ({ size, color }: { size: number; color: string }) => (
  <RefreshCw size={size} color={color} />
);

const renderTrashIcon = ({ size, color }: { size: number; color: string }) => (
  <Trash2 size={size} color={color} />
);

export const SettingsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const auth = useAppSelector((state) => state.auth);
  const sync = useAppSelector((state) => state.sync);
  const receiptBackupEnabled = useAppSelector((state) => state.settings.receiptBackupEnabled);
  const { t, language } = useI18n();

  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  const [ggufModelPath, setGgufModelPath] = useState(
    QwenChatService.getActiveModelPath() ||
      '/data/local/tmp/qwen2.5-0.5b-instruct-q4_k_m.gguf'
  );
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isGgufActive, setIsGgufActive] = useState(QwenChatService.isLocalEngineReady());
  const [modelNotice, setModelNotice] = useState<string | null>(null);

  const handleLoadGgufModel = async () => {
    const cleanPath = ggufModelPath.trim();
    if (!cleanPath) {
      setModelNotice('Vui lòng nhập đường dẫn file .gguf hợp lệ.');
      return;
    }
    setIsLoadingModel(true);
    setModelNotice(null);
    try {
      const extractor = enableQwenOnDeviceModel(cleanPath);
      const [extractorReady, chatReady] = await Promise.all([
        extractor.initModel(),
        QwenChatService.initLocalQwen(cleanPath),
      ]);
      const ready = extractorReady || chatReady;
      setIsGgufActive(ready);
      setModelNotice(
        ready
          ? '✓ Đã nạp thành công trọng số Qwen 2.5 GGUF vào RAM thiết bị (llama.rn)!'
          : 'Không tìm thấy file GGUF tại đường dẫn trên. Hệ thống đang sử dụng On-Device Semantic Engine.'
      );
    } catch {
      setIsGgufActive(false);
      setModelNotice('Không thể khởi tạo file GGUF. Đang duy trì On-Device Semantic Engine.');
    } finally {
      setIsLoadingModel(false);
    }
  };

  const handleReleaseGgufModel = async () => {
    await QwenChatService.releaseLocalQwen();
    setReceiptExtractor(new QwenLlamaExtractor());
    setIsGgufActive(false);
    setModelNotice('Đã giải phóng trọng số GGUF khỏi bộ nhớ RAM.');
  };

  const handleManualSync = () => {
    if (auth.uid) {
      dispatch(triggerSync(auth.uid));
    }
  };

  const handleLanguageChange = (val: string) => {
    dispatch(setLanguage(val as Language));
  };

  const handleDeleteAccount = async () => {
    setIsDeleteModalVisible(false);
    await dispatch(signOutUser());
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.settings.accountSection} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium">
            <Text style={styles.boldLabel}>Email: </Text>
            {auth.email || (language === 'vi' ? 'Chưa đăng nhập' : 'Not signed in')}
          </Text>
          <Text variant="bodyMedium">
            <Text style={styles.boldLabel}>
              {language === 'vi' ? 'Tên hiển thị: ' : 'Display Name: '}
            </Text>
            {auth.displayName || 'PocketWise User'}
          </Text>
          <Text variant="bodySmall" style={styles.uidText}>
            UID: {auth.uid || 'N/A'}
          </Text>
          <Button
            mode="contained-tonal"
            icon={renderUserIcon}
            onPress={() => navigation.navigate('Profile')}
            style={styles.profileBtn}
          >
            {t.settings.profileButton}
          </Button>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={language === 'vi' ? 'Tiện ích & Quản lý' : 'Management & Tools'} />
        <Card.Content style={styles.cardContent}>
          <Button
            mode="text"
            icon={renderBudgetIcon}
            contentStyle={styles.navBtnContent}
            onPress={() => navigation.navigate('Budget')}
          >
            {t.settings.budgetButton}
          </Button>
          <Button
            mode="text"
            icon={renderReceiptIcon}
            contentStyle={styles.navBtnContent}
            onPress={() => navigation.navigate('ReceiptHistory')}
          >
            {t.settings.receiptHistoryButton}
          </Button>
          <Button
            mode="text"
            icon={renderBellIcon}
            contentStyle={styles.navBtnContent}
            onPress={() => navigation.navigate('Notifications')}
          >
            {t.settings.notificationsButton}
          </Button>
          <Button
            mode="text"
            icon={renderHelpIcon}
            contentStyle={styles.navBtnContent}
            onPress={() => navigation.navigate('HelpSupport')}
          >
            {t.settings.helpButton}
          </Button>
          <Button
            mode="text"
            icon={renderInfoIcon}
            contentStyle={styles.navBtnContent}
            onPress={() => navigation.navigate('About')}
          >
            {t.settings.aboutButton}
          </Button>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title
          title={
            language === 'vi' ? 'Mô hình AI On-Device (Qwen 2.5)' : 'On-Device AI Model (Qwen 2.5)'
          }
          subtitle={
            language === 'vi'
              ? 'Bóc tách hóa đơn & Trợ lý tài chính cục bộ'
              : 'Local SLM inference via llama.rn'
          }
          left={renderCpuIcon}
        />
        <Card.Content style={styles.modelContent}>
          <View style={styles.syncStatusRow}>
            <Text variant="bodySmall" style={styles.subtext}>
              {language === 'vi' ? 'Trạng thái Engine:' : 'Engine Status:'}
            </Text>
            <Chip
              compact
              icon={renderSparklesIcon}
              style={isGgufActive ? styles.activeEngineChip : styles.defaultEngineChip}
            >
              {isGgufActive ? 'Native GGUF (llama.rn)' : 'On-Device Semantic AI'}
            </Chip>
          </View>

          <TextInput
            label={language === 'vi' ? 'Đường dẫn file trọng số (.gguf)' : 'Local GGUF Model Path'}
            value={ggufModelPath}
            onChangeText={setGgufModelPath}
            mode="outlined"
            dense
            placeholder="/data/local/tmp/qwen2.5-0.5b-instruct-q4_k_m.gguf"
            style={styles.modelInput}
          />

          <View style={styles.syncStatusRow}>
            <Button
              mode="contained-tonal"
              onPress={handleLoadGgufModel}
              loading={isLoadingModel}
              disabled={isLoadingModel}
              style={styles.loadModelBtn}
            >
              {language === 'vi' ? 'Nạp Model GGUF' : 'Load GGUF Model'}
            </Button>
            {isGgufActive && (
              <Button
                mode="outlined"
                textColor={colors.error}
                onPress={handleReleaseGgufModel}
                style={styles.unloadModelBtn}
              >
                {language === 'vi' ? 'Giải phóng RAM' : 'Unload'}
              </Button>
            )}
          </View>

          {modelNotice ? (
            <Text
              variant="bodySmall"
              style={isGgufActive ? styles.modelActiveNotice : styles.subtext}
            >
              {modelNotice}
            </Text>
          ) : null}
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.settings.languageSection} left={renderGlobeIcon} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" style={styles.languageLabel}>
            {t.settings.languageSelect}:
          </Text>
          <SegmentedButtons
            value={language}
            onValueChange={handleLanguageChange}
            buttons={[
              {
                value: 'vi',
                label: 'Tiếng Việt (VI)',
                style: language === 'vi' ? styles.selectedLangSegment : undefined,
              },
              {
                value: 'en',
                label: 'English (EN)',
                style: language === 'en' ? styles.selectedLangSegment : undefined,
              },
            ]}
          />
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Title title={t.settings.cloudSection} left={renderCloudIcon} />
        <Card.Content style={styles.cardContent}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextContainer}>
              <Text variant="titleSmall">
                {language === 'vi'
                  ? 'Cho phép sao lưu ảnh hóa đơn'
                  : 'Allow receipt image backup'}
              </Text>
              <Text variant="bodySmall" style={styles.subtext}>
                {language === 'vi'
                  ? 'Tùy chọn cho phép sao lưu hóa đơn theo tài khoản đã xác thực.'
                  : 'Opt-in preference for authenticated receipt backup.'}
              </Text>
            </View>
            <Switch
              value={receiptBackupEnabled}
              onValueChange={(val) => {
                dispatch(setReceiptBackupEnabled(val));
              }}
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
                  ? `${language === 'vi' ? 'Lần đồng bộ gần nhất: ' : 'Last synced: '}${new Date(
                      sync.lastSyncedAt
                    ).toLocaleTimeString()}`
                  : language === 'vi'
                  ? 'Chưa đồng bộ'
                  : 'Not synced'}
              </Text>
              {sync.error ? (
                <Text variant="bodySmall" style={styles.syncErrorText}>
                  {sync.error}
                </Text>
              ) : null}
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

      <Card style={styles.card} mode="outlined">
        <Card.Title
          title={language === 'vi' ? 'Cam kết bảo mật & Quyền riêng tư' : 'Security & Privacy'}
          left={renderShieldIcon}
        />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" style={styles.privacyText}>
            •{' '}
            {language === 'vi'
              ? 'Dữ liệu tài chính và hóa đơn của bạn được xử lý trực tiếp trên thiết bị (Local-first & On-device OCR).'
              : 'Financial records and receipts are processed directly on-device (Local-first & On-device OCR).'}
          </Text>
          <Text variant="bodyMedium" style={styles.privacyText}>
            •{' '}
            {language === 'vi'
              ? 'Tuyệt đối không gửi ảnh hóa đơn hay lịch sử chi tiêu cho bên thứ ba hoặc dịch vụ AI đám mây trái phép.'
              : 'Never send receipt photos or financial history to unauthorized 3rd-party services.'}
          </Text>
          <Text variant="bodyMedium" style={styles.privacyText}>
            •{' '}
            {language === 'vi'
              ? `Phân vùng dữ liệu đám mây độc lập tuyệt đối theo tài khoản người dùng (/users/${
                  auth.uid || '{uid}'
                }).`
              : `Strict user data isolation under /users/${auth.uid || '{uid}'}.`}
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card} mode="outlined">
        <Card.Content style={styles.actionCol}>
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

      <Portal>
        <Dialog visible={isDeleteModalVisible} onDismiss={() => setIsDeleteModalVisible(false)}>
          <Dialog.Title>{t.settings.logout}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t.settings.logoutConfirm}</Text>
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
  modelContent: {
    gap: spacing.sm,
  },
  boldLabel: {
    fontWeight: '600',
    color: colors.onSurface,
  },
  uidText: {
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  profileBtn: {
    marginTop: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  navBtnContent: {
    justifyContent: 'flex-start',
  },
  activeEngineChip: {
    backgroundColor: colors.primaryContainer,
  },
  defaultEngineChip: {
    backgroundColor: colors.surfaceVariant,
  },
  modelInput: {
    backgroundColor: colors.surface,
    fontSize: 12,
  },
  loadModelBtn: {
    flex: 1,
  },
  unloadModelBtn: {
    marginLeft: spacing.xs,
  },
  modelActiveNotice: {
    color: colors.primary,
  },
  languageLabel: {
    marginBottom: spacing.sm,
    color: colors.onSurfaceVariant,
  },
  selectedLangSegment: {
    backgroundColor: colors.primaryContainer,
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
  syncErrorText: {
    color: colors.error,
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
});
