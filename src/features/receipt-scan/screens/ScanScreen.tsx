import React, { useState } from 'react';
import { StyleSheet, View, Platform, PermissionsAndroid, Image } from 'react-native';
import { Button, Text, Surface, ActivityIndicator, HelperText } from 'react-native-paper';
import { ScanLine, Image as ImageIcon, Camera, Sparkles, ReceiptText } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
} from 'react-native-image-picker';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { scanAndExtractReceipt, confirmReceipt, clearActiveDraft } from '../receiptSlice';
import { saveTransaction } from '../../transactions/transactionSlice';
import { ReceiptReviewModal } from '../components/ReceiptReviewModal';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderCameraIcon = ({ size, color }: { size: number; color: string }) => (
  <Camera size={size} color={color} />
);

const renderGalleryIcon = ({ size, color }: { size: number; color: string }) => (
  <ImageIcon size={size} color={color} />
);

export const ScanScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const auth = useAppSelector((state) => state.auth);
  const { isProcessing, activeDraft, activeExtraction, consistencyReport, error } =
    useAppSelector((state) => state.receipt);

  const [isReviewVisible, setIsReviewVisible] = useState(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);

  const handleImagePickerResult = async (response: ImagePickerResponse) => {
    // 1. If user cancelled the picker without selecting an image, exit immediately
    if (response.didCancel) {
      return;
    }

    if (response.errorCode) {
      setPickerError(response.errorMessage || 'Không thể chọn ảnh từ thiết bị.');
      return;
    }

    const asset = response.assets?.[0];
    if (!asset?.uri || !auth.uid) {
      return;
    }

    setPickerError(null);
    setSelectedImageUri(asset.uri);

    // 2. Perform on-device OCR and extraction
    const resultAction = await dispatch(
      scanAndExtractReceipt({ uid: auth.uid, imageUri: asset.uri })
    );

    if (scanAndExtractReceipt.fulfilled.match(resultAction)) {
      setIsReviewVisible(true);
    }
  };

  const handleCaptureCamera = async () => {
    if (!auth.uid) {
      return;
    }

    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Quyền sử dụng máy ảnh',
            message: 'PocketWise cần quyền truy cập camera để chụp ảnh hóa đơn của bạn.',
            buttonNeutral: 'Hỏi lại sau',
            buttonNegative: 'Từ chối',
            buttonPositive: 'Đồng ý',
          }
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setPickerError('Ứng dụng chưa được cấp quyền sử dụng máy ảnh.');
          return;
        }
      } catch {
        setPickerError('Lỗi kiểm tra quyền máy ảnh.');
        return;
      }
    }

    launchCamera(
      {
        mediaType: 'photo',
        cameraType: 'back',
        quality: 0.8,
        saveToPhotos: false,
      },
      handleImagePickerResult
    );
  };

  const handlePickGallery = () => {
    if (!auth.uid) {
      return;
    }

    launchImageLibrary(
      {
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      },
      handleImagePickerResult
    );
  };

  const handleConfirm = async (confirmedData: {
    merchant: string;
    date: string;
    total: number;
    categoryId: string;
    note?: string;
  }) => {
    if (!auth.uid || !activeDraft) {
      return;
    }

    const action = await dispatch(
      confirmReceipt({
        uid: auth.uid,
        receiptId: activeDraft.id,
        confirmedMerchant: confirmedData.merchant,
        confirmedDate: confirmedData.date,
        confirmedTotal: confirmedData.total,
        confirmedCategoryId: confirmedData.categoryId,
        confirmedNote: confirmedData.note,
      })
    );

    if (confirmReceipt.fulfilled.match(action)) {
      dispatch(saveTransaction(action.payload.transaction));
      setIsReviewVisible(false);
      setSelectedImageUri(null);
    }
  };

  return (
    <View style={styles.container}>
      <Surface style={styles.previewBox} elevation={1}>
        {isProcessing ? (
          <View style={styles.processingContainer}>
            <ActivityIndicator animating size="large" color={colors.primary} />
            <Text variant="titleMedium" style={styles.processingText}>
              Đang nhận diện chữ & bóc tách hóa đơn...
            </Text>
            <View style={styles.aiBadge}>
              <Sparkles size={16} color={colors.primary} />
              <Text variant="bodySmall" style={styles.aiBadgeText}>
                On-device OCR & Rule-based Validation
              </Text>
            </View>
          </View>
        ) : selectedImageUri ? (
          <View style={styles.imagePreviewContainer}>
            <Image
              source={{ uri: selectedImageUri }}
              style={styles.selectedImage}
              resizeMode="contain"
            />
            <Text variant="bodySmall" style={styles.imageCaption}>
              Đã tải ảnh hóa đơn
            </Text>
          </View>
        ) : (
          <>
            <ScanLine size={64} color={colors.primary} />
            <Text variant="titleMedium" style={styles.previewTitle}>
              Quét hóa đơn thông minh
            </Text>
            <Text variant="bodySmall" style={styles.previewDesc}>
              Nhận diện chữ on-device, tự động trích xuất món hàng & tổng tiền
            </Text>
          </>
        )}
      </Surface>

      {error ? <HelperText type="error">{error}</HelperText> : null}
      {pickerError ? <HelperText type="error">{pickerError}</HelperText> : null}

      <View style={styles.actionContainer}>
        <Button
          mode="contained"
          icon={renderCameraIcon}
          disabled={isProcessing}
          onPress={handleCaptureCamera}
          style={styles.primaryBtn}
          contentStyle={styles.btnContent}
        >
          Chụp ảnh hóa đơn
        </Button>
        <Button
          mode="outlined"
          icon={renderGalleryIcon}
          disabled={isProcessing}
          onPress={handlePickGallery}
          style={styles.secondaryBtn}
          contentStyle={styles.btnContent}
        >
          Chọn ảnh từ thư viện
        </Button>

        <Button
          mode="text"
          icon={({ size, color }) => <ReceiptText size={size} color={color} />}
          onPress={() => navigation.navigate('ReceiptHistory')}
          style={{ marginTop: spacing.xs }}
        >
          Lịch sử hóa đơn đã quét
        </Button>
      </View>

      {/* Review & Confirmation Modal */}
      <ReceiptReviewModal
        visible={isReviewVisible}
        draft={activeDraft}
        extraction={activeExtraction}
        consistency={consistencyReport}
        onDismiss={() => {
          setIsReviewVisible(false);
          dispatch(clearActiveDraft());
        }}
        onConfirm={handleConfirm}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  previewBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    marginVertical: spacing.lg,
    borderWidth: 2,
    borderColor: colors.outlineVariant,
    borderStyle: 'dashed',
  },
  previewTitle: {
    marginTop: spacing.md,
    fontWeight: '600',
    color: colors.onBackground,
  },
  previewDesc: {
    textAlign: 'center',
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  processingContainer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  processingText: {
    fontWeight: '600',
    color: colors.onBackground,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiBadgeText: {
    color: colors.primary,
  },
  imagePreviewContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedImage: {
    width: '100%',
    height: '80%',
    borderRadius: borderRadius.md,
  },
  imageCaption: {
    marginTop: spacing.xs,
    color: colors.onSurfaceVariant,
  },
  actionContainer: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  primaryBtn: {
    borderRadius: borderRadius.md,
  },
  secondaryBtn: {
    borderRadius: borderRadius.md,
    borderColor: colors.primary,
  },
  btnContent: {
    paddingVertical: spacing.xs,
  },
});
