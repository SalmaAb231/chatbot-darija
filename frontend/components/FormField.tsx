import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, radius, shadows, spacing } from '../theme';

interface FormFieldProps extends TextInputProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export default function FormField({
  label,
  icon,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...props
}: FormFieldProps) {
  const { isDark, isRTL } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[styles.label, { color: palette.textMuted, textAlign: isRTL ? 'right' : 'left' }]}>{label}</Text>
      <View
        style={[
          styles.field,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
          isFocused
            ? [
              styles.focusedField,
              {
                borderColor: palette.primary,
                backgroundColor: isDark ? '#3A2C22' : '#FFF3E7',
              },
            ]
            : undefined,
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isFocused ? palette.primary : palette.textSoft}
          style={styles.icon}
        />
        <TextInput
          {...props}
          placeholderTextColor={palette.textSoft}
          style={[
            styles.input,
            {
              color: palette.text,
              textAlign: isRTL ? 'right' : 'left',
            },
            inputStyle,
          ]}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    ...shadows.soft,
  },
  focusedField: {
    borderColor: colors.primary,
  },
  icon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: spacing.sm,
  },
});
