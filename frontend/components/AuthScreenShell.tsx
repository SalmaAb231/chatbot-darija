import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';

import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, darkGradients, gradients, layout, radius, shadows, spacing } from '../theme';

interface AuthScreenShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export default function AuthScreenShell({
  title,
  subtitle,
  children,
  footer,
}: AuthScreenShellProps) {
  const { isDark, t } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const gradientSet = isDark ? darkGradients : gradients;
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 32, layout.authMaxWidth);

  return (
    <LinearGradient colors={gradientSet.authBackground} style={[styles.container, { backgroundColor: palette.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        style={[
          styles.topOrb,
          { backgroundColor: isDark ? 'rgba(196, 102, 31, 0.22)' : 'rgba(196, 102, 31, 0.14)' },
        ]}
      />
      <View
        style={[
          styles.bottomOrb,
          { backgroundColor: isDark ? 'rgba(107, 142, 35, 0.20)' : 'rgba(107, 142, 35, 0.12)' },
        ]}
      />

      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              {
                width: cardWidth,
                backgroundColor: isDark ? 'rgba(46, 35, 27, 0.92)' : 'rgba(255, 253, 249, 0.94)',
                borderColor: isDark ? 'rgba(201, 175, 154, 0.20)' : 'rgba(228, 211, 194, 0.85)',
              },
            ]}
          >
            <LinearGradient colors={gradientSet.badge} style={styles.logoBadge}>
              <Ionicons name="sparkles-outline" size={20} color={palette.primaryDark} />
            </LinearGradient>

            <Text style={[styles.eyebrow, { color: palette.primaryDark }]}>{t('app_name')}</Text>
            <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
            {subtitle ? <Text style={[styles.subtitle, { color: palette.textMuted }]}>{subtitle}</Text> : null}

            <View style={styles.formArea}>{children}</View>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 112 : 96,
    paddingBottom: spacing.xxl,
  },
  topOrb: {
    position: 'absolute',
    top: -40,
    right: -20,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(196, 102, 31, 0.14)',
  },
  bottomOrb: {
    position: 'absolute',
    bottom: -30,
    left: -10,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(107, 142, 35, 0.12)',
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    ...shadows.strong,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  eyebrow: {
    textAlign: 'center',
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  title: {
    textAlign: 'center',
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  subtitle: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  formArea: {
    width: '100%',
  },
  footer: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
});
