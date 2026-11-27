import React, { useState } from 'react';
import { StyleSheet, View, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText, ActivityIndicator, Divider } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signInUser, signInWithGoogleUser, clearError } from '../authSlice';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export const SignInScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { isLoading, isGoogleLoading, error: authError } = useAppSelector((state) => state.auth);
  const isBusy = isLoading || isGoogleLoading;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSignIn = async () => {
    dispatch(clearError());
    if (!email.trim() || !password.trim()) {
      setLocalError('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }
    setLocalError(null);
    await dispatch(signInUser({ email: email.trim(), password }));
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    dispatch(clearError());
    await dispatch(signInWithGoogleUser());
  };

  const errorMessage = localError || authError;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>
          Chào mừng trở lại!
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Đăng nhập vào tài khoản của bạn để tiếp tục
        </Text>
      </View>

      <View style={styles.form}>
        <TextInput
          label="Email"
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            if (errorMessage) {
              setLocalError(null);
              dispatch(clearError());
            }
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          mode="outlined"
          disabled={isBusy}
          style={styles.input}
        />
        <TextInput
          label="Mật khẩu"
          value={password}
          onChangeText={(val) => {
            setPassword(val);
            if (errorMessage) {
              setLocalError(null);
              dispatch(clearError());
            }
          }}
          secureTextEntry={!showPassword}
          right={
            <TextInput.Icon
              icon={showPassword ? 'eye-off' : 'eye'}
              onPress={() => setShowPassword(!showPassword)}
            />
          }
          mode="outlined"
          disabled={isBusy}
          style={styles.input}
        />

        <View style={styles.forgotRow}>
          <Button
            mode="text"
            compact
            disabled={isBusy}
            onPress={() => {
              dispatch(clearError());
              navigation.navigate('ForgotPassword', { initialEmail: email.trim() || undefined });
            }}
          >
            Quên mật khẩu?
          </Button>
        </View>

        {errorMessage ? <HelperText type="error">{errorMessage}</HelperText> : null}

        <Button
          mode="contained"
          onPress={handleSignIn}
          disabled={isBusy}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          {isLoading ? (
            <ActivityIndicator animating color={colors.onPrimary} size="small" />
          ) : (
            'Đăng nhập'
          )}
        </Button>

        <View style={styles.dividerRow}>
          <Divider style={styles.dividerLine} />
          <Text variant="labelSmall" style={styles.dividerText}>
            HOẶC
          </Text>
          <Divider style={styles.dividerLine} />
        </View>

        <GoogleSignInButton
          onPress={handleGoogleSignIn}
          loading={isGoogleLoading}
          disabled={isBusy}
          label="Tiếp tục với Google"
        />
      </View>

      <View style={styles.footer}>
        <Text variant="bodyMedium" style={styles.footerText}>
          Chưa có tài khoản?{' '}
        </Text>
        <Button
          mode="text"
          compact
          disabled={isBusy}
          onPress={() => {
            dispatch(clearError());
            navigation.navigate('SignUp');
          }}
        >
          Đăng ký ngay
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
  },
  form: {
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
  },
  forgotRow: {
    alignItems: 'flex-end',
  },
  button: {
    marginTop: spacing.xs,
    borderRadius: borderRadius.md,
  },
  buttonContent: {
    paddingVertical: spacing.xs,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  dividerLine: {
    flex: 1,
    backgroundColor: colors.outline,
  },
  dividerText: {
    color: colors.onSurfaceVariant,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    color: colors.onSurfaceVariant,
  },
});
