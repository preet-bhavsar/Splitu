import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'system' | 'light' | 'dark';

interface UiState {
  themePreference: ThemePreference;
  pendingInviteCode: string | null;
  setThemePreference: (pref: ThemePreference) => void;
  setPendingInviteCode: (code: string | null) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      themePreference: 'system',
      pendingInviteCode: null,
      setThemePreference: (themePreference) => set({ themePreference }),
      setPendingInviteCode: (pendingInviteCode) => set({ pendingInviteCode }),
    }),
    {
      name: 'splittu-ui-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        themePreference: state.themePreference,
        pendingInviteCode: state.pendingInviteCode,
      }),
    },
  ),
);
