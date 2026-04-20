import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, darkGradients, gradients, radius, shadows, spacing } from '../theme';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
}

// Shared button keeps CTA treatment consistent across auth, chat, and dialogs.
export default function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  icon,
  variant = 'primary',
  style,
}: PrimaryButtonProps) {
  const { isDark } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const gradientSet = isDark ? darkGradients : gradients;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.pressable,
        style,
        pressed && !isDisabled ? styles.pressed : undefined,
        isDisabled ? styles.disabled : undefined,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient colors={gradientSet.primaryButton} style={styles.gradientButton}>
          <View style={styles.content}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                {icon ? <Ionicons name={icon} size={18} color="#FFFFFF" style={styles.icon} /> : null}
                <Text style={styles.primaryLabel}>{title}</Text>
              </>
            )}
          </View>
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.flatButton,
            variant === 'danger'
              ? [styles.dangerButton, isDark ? styles.dangerButtonDark : undefined]
              : [styles.secondaryButton, { backgroundColor: palette.surface, borderColor: palette.border }],
          ]}
        >
          <View style={styles.content}>
            {loading ? (
              <ActivityIndicator color={variant === 'danger' ? palette.danger : palette.text} />
            ) : (
              <>
                {icon ? (
                  <Ionicons
                    name={icon}
                    size={18}
                    color={variant === 'danger' ? palette.danger : palette.text}
                    style={styles.icon}
                  />
                ) : null}
                <Text
                  style={[
                    styles.flatLabel,
                    { color: palette.text },
                    variant === 'danger' ? styles.dangerLabel : undefined,
                    variant === 'danger' ? { color: palette.danger } : undefined,
                  ]}
                >
                  {title}
                </Text>
              </>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: radius.md,
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.96,
  },
  disabled: {
    opacity: 0.55,
  },
  gradientButton: {
    borderRadius: radius.md,
    minHeight: 54,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    ...shadows.soft,
  },
  flatButton: {
    borderRadius: radius.md,
    minHeight: 54,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  dangerButton: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  dangerButtonDark: {
    backgroundColor: '#2B1822',
    borderColor: '#4A1E2F',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: spacing.sm,
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  flatLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  dangerLabel: {
    color: colors.danger,
  },
});
