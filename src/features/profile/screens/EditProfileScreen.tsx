import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Button, TextInput, HelperText } from 'react-native-paper';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { setCredentials } from '../../auth/authSlice';
import { useI18n } from '../../../i18n/useI18n';
import { colors, spacing, borderRadius } from '../../../theme/tokens';
import { Check, ArrowLeft } from 'lucide-react-native';

type Props = NativeStackScreenProps<AppStackParamList, 'EditProfile'>;

export const EditProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);

  const [displayName, setDisplayName] = useState(auth.displayName || '');
  const [phone, setPhone] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = () => {
    if (auth.uid) {
      dispatch(
        setCredentials({
          uid: auth.uid,
          email: auth.email,
          displayName: displayName.trim() || auth.displayName,
        })
      );
      setSavedSuccess(true);
      setTimeout(() => {
        navigation.goBack();
      }, 800);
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
            onChangeText={setPhone}
            placeholder="0987 654 321"
            keyboardType="phone-pad"
            mode="outlined"
            style={styles.input}
          />

          {savedSuccess && (
            <HelperText type="info" style={styles.successText}>
              ✓ {t.common.success}!
            </HelperText>
          )}

          <Button
            mode="contained"
            icon={({ size, color }) => <Check size={size} color={color} />}
            onPress={handleSave}
            style={styles.saveButton}
            contentStyle={styles.buttonContent}
          >
            {t.profile.saveChanges}
          </Button>

          <Button
            mode="outlined"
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
