/**
 * Semantic design tokens for Splittu — Premium Minimal Fintech
 * Emerald primary, crisp light/dark surfaces, WCAG AA contrast.
 */
export const lightTokens = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',
  primary: '#059669',
  primaryPressed: '#047857',
  primarySoft: '#ECFDF5',
  primaryText: '#065F46',
  positive: '#059669',
  positiveSoft: '#ECFDF5',
  negative: '#E11D48',
  negativeSoft: '#FFF1F2',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  iconMuted: '#94A3B8',
} as const;

export const darkTokens = {
  background: '#09090B',
  surface: '#18181B',
  surfaceMuted: '#27272A',
  border: '#27272A',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textInverse: '#09090B',
  primary: '#10B981',
  primaryPressed: '#059669',
  primarySoft: '#064E3B',
  primaryText: '#6EE7B7',
  positive: '#34D399',
  positiveSoft: '#064E3B',
  negative: '#FB7185',
  negativeSoft: '#4C0519',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  tabBar: '#09090B',
  tabBarBorder: '#27272A',
  iconMuted: '#71717A',
} as const;

export type ThemeTokens = {
  [K in keyof typeof lightTokens]: string;
};

export const CATEGORY_COLORS: Record<string, { light: string; dark: string; bgLight: string; bgDark: string }> = {
  emerald: { light: '#059669', dark: '#34D399', bgLight: '#ECFDF5', bgDark: '#064E3B' },
  teal: { light: '#0D9488', dark: '#2DD4BF', bgLight: '#F0FDFA', bgDark: '#134E4A' },
  sky: { light: '#0284C7', dark: '#38BDF8', bgLight: '#F0F9FF', bgDark: '#0C4A6E' },
  indigo: { light: '#4F46E5', dark: '#818CF8', bgLight: '#EEF2FF', bgDark: '#312E81' },
  amber: { light: '#D97706', dark: '#FBBF24', bgLight: '#FFFBEB', bgDark: '#451A03' },
  purple: { light: '#7C3AED', dark: '#A78BFA', bgLight: '#F5F3FF', bgDark: '#2E1065' },
  rose: { light: '#E11D48', dark: '#FB7185', bgLight: '#FFF1F2', bgDark: '#4C0519' },
  cyan: { light: '#0891B2', dark: '#22D3EE', bgLight: '#ECFEFF', bgDark: '#164E63' },
  red: { light: '#DC2626', dark: '#F87171', bgLight: '#FEF2F2', bgDark: '#450A0A' },
  slate: { light: '#475569', dark: '#94A3B8', bgLight: '#F1F5F9', bgDark: '#27272A' },
};
