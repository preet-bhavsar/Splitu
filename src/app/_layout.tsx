import '../../global.css';
import React, { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { queryClient, setupQueryFocusListener } from '@/lib/queryClient';
import { useTheme } from '@/theme/useTheme';
import { usePendingUpiStore } from '@/stores/usePendingUpiStore';

function RootNavigator() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const activeIntent = usePendingUpiStore((s) => s.activeIntent);

  // Resume prompt when returning from an external UPI payment app
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'active' && activeIntent) {
        const elapsedMs = Date.now() - activeIntent.launchedAt;
        if (elapsedMs > 1200) {
          router.push({
            pathname: '/groups/[groupId]/upi-pay',
            params: {
              groupId: activeIntent.groupId,
              toUserId: activeIntent.toUserId,
              toUserName: activeIntent.toUserName,
              toVpa: activeIntent.toVpa,
              amountMinor: String(activeIntent.amountMinor),
              returned: '1',
            },
          });
        }
      }
    });
    return () => sub.remove();
  }, [activeIntent, router]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)/setup-profile" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="groups/create"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="groups/[groupId]/index" />
        <Stack.Screen name="groups/[groupId]/settings" />
        <Stack.Screen
          name="groups/[groupId]/invite"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="groups/[groupId]/add-expense"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="groups/[groupId]/expenses/[expenseId]" />
        <Stack.Screen name="groups/[groupId]/settle" />
        <Stack.Screen name="groups/[groupId]/upi-pay" />
        <Stack.Screen name="join/[code]" />
        <Stack.Screen name="notifications" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    return setupQueryFocusListener();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
