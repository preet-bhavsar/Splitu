import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/theme/useTheme';
import { useUiStore } from '@/stores/useUiStore';

export default function IndexGate() {
  const { session, profile, loading, configured } = useAuth();
  const { colors } = useTheme();
  const pendingInviteCode = useUiStore((s) => s.pendingInviteCode);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // If Firebase isn't configured yet, send user to welcome screen where setup note is shown
  if (!configured || !session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (profile && !profile.onboarding_completed) {
    return <Redirect href="/(onboarding)/setup-profile" />;
  }

  if (pendingInviteCode) {
    return <Redirect href={{ pathname: '/join/[code]', params: { code: pendingInviteCode } }} />;
  }

  return <Redirect href="/(tabs)" />;
}
