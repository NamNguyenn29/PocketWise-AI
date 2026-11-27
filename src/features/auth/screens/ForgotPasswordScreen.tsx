import React, { useState } from 'react';
import { StyleSheet, View, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText, ActivityIndicator } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Mail } from 'lucide-react-native';
import { AuthStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { requestPasswordReset, clearError } from '../authSlice';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

const renderMailIcon = ({ size, color }: { size: number; color: string }) => (
  <Mail size={size} color={color} />
);

export const ForgotPasswordScreen: React.FC<Props> = ({ route, navigation }) => {
  const dispatch = useAppDispatch();
  const { isLoading, error: authError } = useAppSelector((state) => state.auth);

  const [email, setEmail] = useState(route.params?.initialEmail || '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  const handleReset = async () => {
    dispatch(clearError());
    setSentSuccess(false);
    const trimmed = email.trim();
    if (!trimmed) {
      setLocalError('Vui lòng nhập địa chỉ email đã đăng ký.');
      return;
    }
    setLocalError(null);
    const result = await dispatch(requestPasswordReset(trimmed));
    if (requestPasswordReset.fulfilled.match(result)) {
      setSentSuccess(true);
    }
  };

  const errorMessage = localError || authError;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>
          Khôi phục mật khẩu
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Nhập email tài khoản của bạn. PocketWise sẽ gửi đường dẫn đặt lại mật khẩu qua Firebase Authentication.
        </Text>
      </View>

      <View style={styles.form}>
        <TextInput
          label="Email tài khoản"
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            setSentSuccess(false);
            if (errorMessage) {
              setLocalError(null);
              dispatch(clearError());
            }
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          mode="outlined"
          disabled={isLoading}
          style={styles.input}
        />

        {errorMessage ? <HelperText type="error">{errorMessage}</HelperText> : null}
        {sentSuccess ? (
          <HelperText type="info" style={styles.successText}>
            Đã gửi hướng dẫn khôi phục mật khẩu tới {email.trim()}. Vui lòng kiểm tra hộp thư đến.
          </HelperText>
        ) : null}

        <Button
          mode="contained"
          icon={isLoading ? undefined : renderMailIcon}
          onPress={handleReset}
          disabled={isLoading}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          {isLoading ? (
            <ActivityIndicator animating color={colors.onPrimary} size="small" />
          ) : (
            'Gửi email đặt lại mật khẩu'
          )}
        </Button>

        <Button
          mode="text"
          disabled={isLoading}
          onPress={() => {
            dispatch(clearError());
            navigation.goBack();
          }}
        >
          Quay lại đăng nhập
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  header: {
    marginBottom: spacing.xl,
  },
  title: {
    fontWeight: '700',
    color: colors.onBackground,
    marginBottom: spacing.xs,
  },
  subtitle: {
    color: colors.onSurfaceVariant,
    lineHeight: 20,
  },
  form: {
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
  },
  successText: {
    color: colors.success,
    fontWeight: '600',
  },
  button: {
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
  },
  buttonContent: {
    paddingVertical: spacing.xs,
  },
});
