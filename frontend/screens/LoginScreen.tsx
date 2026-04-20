import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import AuthScreenShell from '../components/AuthScreenShell';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { API_ROUTES, fetchWithTimeout, getNetworkErrorMessage } from '../config/api';
import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, spacing } from '../theme';

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

interface Props {
  navigation: any;
  setIsAuthenticated: (value: boolean) => void;
  setUserData: (userData: UserData) => void;
}

export default function LoginScreen({ navigation, setIsAuthenticated, setUserData }: Props) {
  const { isDark, isRTL, t } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(t('error'), t('fill_all_fields'));
      return;
    }

    setLoading(true);
    try {
      const res = await fetchWithTimeout(API_ROUTES.login, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (res.ok) {
        const userRes = await fetchWithTimeout(API_ROUTES.me, {
          headers: {
            Authorization: `Bearer ${data.access_token}`,
            'Content-Type': 'application/json',
          },
        });
        const userInfo = userRes.ok ? await userRes.json() : null;
        const userData: UserData = {
          id: userInfo?.id || 0,
          first_name: userInfo?.first_name || t('default_user'),
          last_name: userInfo?.last_name || '',
          email,
          access_token: data.access_token,
        };

        setUserData(userData);
        setIsAuthenticated(true);
      } else {
        Alert.alert(t('error'), data.detail || t('invalid_credentials'));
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
      title={t('login_title')}
      footer={
        <Pressable onPress={() => !loading && navigation.navigate('Register')}>
          <Text
            style={[
              styles.footerText,
              { color: palette.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('no_account')}{' '}
            <Text style={[styles.footerLink, { color: palette.primary }]}>{t('create_account')}</Text>
          </Text>
        </Pressable>
      }
    >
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
        onSubmitEditing={handleLogin}
      />

      <PrimaryButton
        title={t('login_title')}
        icon="log-in-outline"
        onPress={handleLogin}
        loading={loading}
      />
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
