import { Platform } from 'react-native';

// Shared design tokens keep auth, chat, history, and dialogs visually aligned.
export const colors = {
  primary: '#C4661F',
  secondary: '#6B8E23',
  primaryDark: '#A65216',
  secondaryDark: '#5C7A1E',
  accentBlue: '#EFD9BE',
  accentGreen: '#DDE8C4',
  background: '#FFF8F0',
  backgroundAlt: '#F7EBDD',
  surface: '#FFFDF9',
  surfaceMuted: '#F5E9DA',
  border: '#E4D3C2',
  borderStrong: '#D2BBA3',
  text: '#3E2C23',
  textMuted: '#7A6254',
  textSoft: '#A58B78',
  success: '#6B8E23',
  danger: '#B64B3A',
  warning: '#C2872B',
  overlay: 'rgba(62, 44, 35, 0.42)',
  userBubble: '#C4661F',
  botBubble: '#F5E9DA',
  userBubbleText: '#FFFFFF',
  botBubbleText: '#3E2C23',
};

export const darkColors = {
  primary: '#D8894B',
  secondary: '#88A93D',
  primaryDark: '#C4661F',
  secondaryDark: '#6B8E23',
  accentBlue: '#5A4436',
  accentGreen: '#4C5B2B',
  background: '#211811',
  backgroundAlt: '#2A1F16',
  surface: '#2E231B',
  surfaceMuted: '#3A2C22',
  border: '#4A382B',
  borderStrong: '#5C4636',
  text: '#F5E9DA',
  textMuted: '#C9AF9A',
  textSoft: '#A98F7A',
  success: '#88A93D',
  danger: '#E07A5F',
  warning: '#D9A441',
  overlay: 'rgba(20, 14, 10, 0.72)',
  userBubble: '#C4661F',
  botBubble: '#3A2C22',
  userBubbleText: '#FFFFFF',
  botBubbleText: '#F5E9DA',
};

export const gradients = {
  appBackground: ['#FFF8F0', '#F2E6D8'] as const,
  authBackground: ['#FFF8F0', '#F5E9DA', '#F0E1D2'] as const,
  primaryButton: ['#6B8E23', '#5C7A1E'] as const,
  header: ['#AF541A', '#C4661F'] as const,
  badge: ['#EED8C0', '#E3D4B7'] as const,
};

export const darkGradients = {
  appBackground: ['#211811', '#2A1F16'] as const,
  authBackground: ['#241A13', '#2B2018', '#32251C'] as const,
  primaryButton: ['#88A93D', '#6B8E23'] as const,
  header: ['#7A3C14', '#8C4518'] as const,
  badge: ['#4A382B', '#3E2F24'] as const,
};

type GradientPalette = {
  appBackground: readonly [string, string];
  authBackground: readonly [string, string, string];
  primaryButton: readonly [string, string];
  header: readonly [string, string];
  badge: readonly [string, string];
};

export type ThemeColors = typeof colors;
export type ThemeGradients = GradientPalette;
export type ThemeMode = 'light' | 'dark';

export function getThemeColors(mode: ThemeMode): ThemeColors {
  return mode === 'dark' ? darkColors : colors;
}

export function getThemeGradients(mode: ThemeMode): ThemeGradients {
  return mode === 'dark' ? darkGradients : gradients;
}

export const radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 36,
};

export const layout = {
  authMaxWidth: 460,
  chatMaxWidth: 980,
  messageMaxWidth: 780,
};

export const shadows = {
  soft: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
    },
    android: {
      elevation: 6,
    },
    default: {
      boxShadow: '0px 10px 24px rgba(15, 23, 42, 0.08)',
    },
  }),
  strong: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.14,
      shadowRadius: 24,
    },
    android: {
      elevation: 10,
    },
    default: {
      boxShadow: '0px 16px 32px rgba(15, 23, 42, 0.14)',
    },
  }),
};
