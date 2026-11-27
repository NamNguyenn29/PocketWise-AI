import React, { useState } from 'react';
import { StyleSheet, View, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText, ActivityIndicator, Divider } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { signUpUser, signInWithGoogleUser, clearError } from '../authSlice';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export const SignUpScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { isLoading, isGoogleLoading, error: authError } = useAppSelector((state) => state.auth);
  const isBusy = isLoading || isGoogleLoading;

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSignUp = async () => {
    dispatch(clearError());
    if (!email.trim() || !password.trim()) {
      setLocalError('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }
    if (password.length < 6) {
      setLocalError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    setLocalError(null);
    await dispatch(
      signUpUser({
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
      })
    );
  };

  const handleGoogleSignUp = async () => {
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
          Tạo tài khoản mới
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Bắt đầu hành trình làm chủ tài chính của bạn
        </Text>
      </View>

      <View style={styles.form}>
        <TextInput
          label="Tên hiển thị"
          value={displayName}
          onChangeText={setDisplayName}
          mode="outlined"
          disabled={isBusy}
          style={styles.input}
        />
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
          label="Mật khẩu (tối thiểu 6 ký tự)"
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

        {errorMessage ? <HelperText type="error">{errorMessage}</HelperText> : null}

        <Button
          mode="contained"
          onPress={handleSignUp}
          disabled={isBusy}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          {isLoading ? (
            <ActivityIndicator animating color={colors.onPrimary} size="small" />
          ) : (
            'Đăng ký'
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
          onPress={handleGoogleSignUp}
          loading={isGoogleLoading}
          disabled={isBusy}
          label="Đăng ký bằng Google"
        />
      </View>

      <View style={styles.footer}>
        <Text variant="bodyMedium" style={styles.footerText}>
          Đã có tài khoản?{' '}
        </Text>
        <Button
          mode="text"
          compact
          disabled={isBusy}
          onPress={() => {
            dispatch(clearError());
            navigation.navigate('SignIn');
          }}
        >
          Đăng nhập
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
  button: {
    marginTop: spacing.md,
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
