import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text, Surface, HelperText } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Wallet, ShieldCheck, Zap } from 'lucide-react-native';
import { AuthStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signInWithGoogleUser, clearError } from '../authSlice';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export const WelcomeScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { isGoogleLoading, isLoading, error } = useAppSelector((state) => state.auth);
  const isBusy = isLoading || isGoogleLoading;

  const handleGoogleSignIn = () => {
    dispatch(clearError());
    dispatch(signInWithGoogleUser());
  };

  return (
    <View style={styles.container}>
      <View style={styles.heroSection}>
        <Surface style={styles.iconCircle} elevation={2}>
          <Wallet size={48} color={colors.primary} />
        </Surface>
        <Text variant="headlineMedium" style={styles.title}>
          PocketWise AI
        </Text>
        <Text variant="bodyLarge" style={styles.subtitle}>
          Quản lý tài chính cá nhân thông minh, quét hóa đơn bằng AI cục bộ & bảo mật tuyệt đối.
        </Text>
      </View>

      <View style={styles.featuresSection}>
        <View style={styles.featureItem}>
          <ShieldCheck size={20} color={colors.primary} />
          <Text variant="bodyMedium" style={styles.featureText}>
            Dữ liệu lưu trên thiết bị & đồng bộ an toàn
          </Text>
        </View>
        <View style={styles.featureItem}>
          <Zap size={20} color={colors.primary} />
          <Text variant="bodyMedium" style={styles.featureText}>
            Quét & nhận diện hóa đơn ngay cả khi offline
          </Text>
        </View>
      </View>

      <View style={styles.actionSection}>
        {error ? <HelperText type="error">{error}</HelperText> : null}

        <GoogleSignInButton
          onPress={handleGoogleSignIn}
          loading={isGoogleLoading}
          disabled={isBusy}
          label="Đăng nhập nhanh bằng Google"
        />

        <Button
          mode="contained"
          disabled={isBusy}
          onPress={() => {
            dispatch(clearError());
            navigation.navigate('SignIn');
          }}
          style={styles.primaryButton}
          contentStyle={styles.buttonContent}
        >
          Đăng nhập bằng Email
        </Button>
        <Button
          mode="outlined"
          disabled={isBusy}
          onPress={() => {
            dispatch(clearError());
            navigation.navigate('SignUp');
          }}
          style={styles.secondaryButton}
          contentStyle={styles.buttonContent}
        >
          Tạo tài khoản mới
        </Button>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  heroSection: {
    alignItems: 'center',
    marginTop: spacing.xxl,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontWeight: '700',
    color: colors.onBackground,
    marginBottom: spacing.xs,
  },
  subtitle: {
    textAlign: 'center',
    color: colors.onSurfaceVariant,
    paddingHorizontal: spacing.md,
  },
  featuresSection: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureText: {
    color: colors.onSurfaceVariant,
  },
  actionSection: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  primaryButton: {
    borderRadius: borderRadius.md,
  },
  secondaryButton: {
    borderRadius: borderRadius.md,
    borderColor: colors.primary,
  },
  buttonContent: {
    paddingVertical: spacing.xs,
  },
});
