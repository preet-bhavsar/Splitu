import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';

export default function NotFoundScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <ScreenContainer edges={['top', 'bottom']} contentContainerStyle={{ justifyContent: 'center' }}>
      <Card style={{ alignItems: 'center', gap: 12, padding: 28 }}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>Page not found</Text>
        <Text style={{ fontSize: 14, color: colors.textMuted, textAlign: 'center' }}>
          This link may have moved or expired.
        </Text>
        <Button title="Back to Home" onPress={() => router.replace('/')} />
      </Card>
    </ScreenContainer>
  );
}
