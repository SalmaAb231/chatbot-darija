import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import AuthScreenShell from '../components/AuthScreenShell';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { API_ROUTES, getNetworkErrorMessage } from '../config/api';
import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, radius, spacing } from '../theme';

interface Props {
  navigation: any;
  route: any;
}

export default function VerifyCodeScreen({ navigation, route }: Props) {
  const { isDark, isRTL, t } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const { email } = route.params;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    try {
      setLoading(true);
      const res = await fetch(API_ROUTES.verify, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert(t('success'), data.message || t('verify_success'));
        navigation.navigate('Login');
      } else {
        Alert.alert(t('error'), data.detail || t('verify_invalid_code'));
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
      title={t('verify_title')}
    >
      <View
        style={[
          styles.noticeCard,
          {
            backgroundColor: isDark ? '#3A2C22' : '#F9EBDD',
            borderColor: palette.border,
          },
        ]}
      >
        <Text style={[styles.noticeLabel, { color: palette.textMuted, textAlign: isRTL ? 'right' : 'left' }]}>
          {t('verify_sent_to')}
        </Text>
        <Text style={[styles.noticeEmail, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>{email}</Text>
      </View>

      <FormField
        label={t('verify_code_label')}
        icon="shield-checkmark-outline"
        placeholder={t('verify_code_placeholder')}
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        editable={!loading}
        inputStyle={{ textAlign: isRTL ? 'right' : 'left' }}
        onSubmitEditing={handleVerify}
      />

      <PrimaryButton title={t('verify_confirm')} icon="checkmark-circle-outline" onPress={handleVerify} loading={loading} />
      <PrimaryButton title={t('back_to_login')} onPress={() => navigation.navigate('Login')} variant="secondary" />
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  noticeCard: {
    backgroundColor: '#F9EBDD',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E4D3C2',
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  noticeLabel: {
    fontSize: 13,
    marginBottom: spacing.xs,
  },
  noticeEmail: {
    fontSize: 15,
    fontWeight: '700',
  },
});
