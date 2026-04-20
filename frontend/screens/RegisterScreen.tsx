import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import AuthScreenShell from '../components/AuthScreenShell';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { API_ROUTES, getNetworkErrorMessage } from '../config/api';
import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, spacing } from '../theme';

interface Props {
  navigation: any;
}

export default function RegisterScreen({ navigation }: Props) {
  const { isDark, isRTL, t } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    try {
      setLoading(true);
      const res = await fetch(API_ROUTES.register, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          password,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert(t('success'), data.message || t('register_success'));
        navigation.navigate('Verify', { email });
      } else {
        Alert.alert(t('error'), data.detail || t('register_failed'));
      }
    } catch (error) {
      console.log(error);
      Alert.alert(t('error'), getNetworkErrorMessage());
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenShell
      title={t('register_title')}
      footer={
        <Pressable onPress={() => !loading && navigation.navigate('Login')}>
          <Text
            style={[
              styles.footerText,
              { color: palette.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('already_have_account')}{' '}
            <Text style={[styles.footerLink, { color: palette.primary }]}>{t('login_title')}</Text>
          </Text>
        </Pressable>
      }
    >
      <FormField
        label={t('first_name_label')}
        icon="person-outline"
        placeholder={t('first_name_placeholder')}
        value={firstName}
        onChangeText={setFirstName}
        editable={!loading}
        inputStyle={{ textAlign: isRTL ? 'right' : 'left' }}
      />

      <FormField
        label={t('last_name_label')}
        icon="people-outline"
        placeholder={t('last_name_placeholder')}
        value={lastName}
        onChangeText={setLastName}
        editable={!loading}
        inputStyle={{ textAlign: isRTL ? 'right' : 'left' }}
      />

      <FormField
        label={t('email_label')}
        icon="mail-outline"
        placeholder={t('email_placeholder')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!loading}
        inputStyle={{ textAlign: isRTL ? 'right' : 'left' }}
      />

      <FormField
        label={t('password_label')}
        icon="lock-closed-outline"
        placeholder={t('password_placeholder')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        editable={!loading}
        inputStyle={{ textAlign: isRTL ? 'right' : 'left' }}
        onSubmitEditing={handleRegister}
      />

      <PrimaryButton title={t('register_title')} icon="person-add-outline" onPress={handleRegister} loading={loading} />
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  footerText: {
    fontSize: 14,
    marginTop: spacing.sm,
  },
  footerLink: {
    fontWeight: '700',
  },
});
