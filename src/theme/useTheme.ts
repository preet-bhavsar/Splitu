import { useColorScheme } from 'react-native';
import { useUiStore } from '@/stores/useUiStore';
import { darkTokens, lightTokens, type ThemeTokens } from './tokens';

export interface AppTheme {
  isDark: boolean;
  colors: ThemeTokens;
}

export function useTheme(): AppTheme {
  const systemScheme = useColorScheme();
  const preference = useUiStore((s) => s.themePreference);
  const isDark = preference === 'system' ? systemScheme === 'dark' : preference === 'dark';

  return {
    isDark,
    colors: isDark ? darkTokens : lightTokens,
  };
}
