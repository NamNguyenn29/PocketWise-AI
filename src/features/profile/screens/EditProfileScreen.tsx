import React, { useState } from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { Card, Button, TextInput, HelperText } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check } from 'lucide-react-native';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { updateUserProfile } from '../../auth/authSlice';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'EditProfile'>;

const renderCheckIcon = ({ size, color }: { size: number; color: string }) => (
  <Check size={size} color={color} />
);

export const EditProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);

  const [displayName, setDisplayName] = useState(auth.displayName || auth.profile?.displayName || '');
  const [phone, setPhone] = useState(auth.profile?.phoneNumber || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = async () => {
    if (!auth.uid) {
      return;
    }
    const result = await dispatch(
      updateUserProfile({
        uid: auth.uid,
        email: auth.email,
        displayName,
        phoneNumber: phone,
        existingProfile: auth.profile,
      })
    );
    if (updateUserProfile.fulfilled.match(result)) {
      setSavedSuccess(true);
      setTimeout(() => {
        navigation.goBack();
      }, 600);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card} mode="elevated">
        <Card.Title title={t.profile.editTitle} />
        <Card.Content style={styles.form}>
          <TextInput
            label={t.profile.displayName}
            value={displayName}
            onChangeText={(text) => {
              setDisplayName(text);
              setSavedSuccess(false);
            }}
            mode="outlined"
            style={styles.input}
          />

          <TextInput
            label={t.profile.email}
            value={auth.email || ''}
            disabled
            mode="outlined"
            style={styles.input}
          />

          <TextInput
            label="Số điện thoại"
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              setSavedSuccess(false);
            }}
            placeholder="0987 654 321"
            keyboardType="phone-pad"
            mode="outlined"
            style={styles.input}
          />

          {auth.error ? <HelperText type="error">{auth.error}</HelperText> : null}

          {savedSuccess && (
            <HelperText type="info" style={styles.successText}>
              ✓ {t.common.success}!
            </HelperText>
          )}

          <Button
            mode="contained"
            icon={renderCheckIcon}
            loading={auth.isLoading}
            disabled={auth.isLoading}
            onPress={handleSave}
            style={styles.saveButton}
            contentStyle={styles.buttonContent}
          >
            {t.profile.saveChanges}
          </Button>

          <Button
            mode="outlined"
            disabled={auth.isLoading}
            onPress={() => navigation.goBack()}
            style={styles.cancelButton}
          >
            {t.common.cancel}
          </Button>
        </Card.Content>
      </Card>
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
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  form: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
  },
  saveButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  cancelButton: {
    borderRadius: borderRadius.md,
  },
  buttonContent: {
    paddingVertical: spacing.xs,
  },
  successText: {
    color: colors.success,
    fontWeight: '600',
    textAlign: 'center',
  },
});
