import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Users } from '@/components/ui/icons';
import { Button, Card, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAcceptGroupInvite } from '@/features/groups/api';
import { useUiStore } from '@/stores/useUiStore';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';

interface InvitePreview {
  group_name: string;
  group_type: string;
  currency: string;
  member_count: number;
  invited_by_name: string;
}

export default function JoinGroupScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { session } = useAuth();
  const setPendingInviteCode = useUiStore((s) => s.setPendingInviteCode);
  const acceptInvite = useAcceptGroupInvite();

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadPreview = async () => {
      try {
        if (!functions) {
          if (active) setError('Firebase is not configured.');
          return;
        }
        const previewFn = httpsCallable<{ token: string }, InvitePreview & { status?: string; error?: string; message?: string; invited_by_name?: string; inviter_name?: string }>(
          functions,
          'previewGroupInvitation',
        );
        const res = await previewFn({ token: code });
        const data = res.data;
        if (!active) return;
        if (!data || data.error || ['invalid', 'expired', 'revoked', 'exhausted'].includes(data.status ?? '')) {
          setError(data?.message ?? data?.error ?? 'Invalid invite link');
        } else {
          setPreview({
            group_name: data.group_name,
            group_type: data.group_type,
            currency: data.currency,
            member_count: data.member_count,
            invited_by_name: data.inviter_name ?? data.invited_by_name ?? 'A friend',
          });
        }
      } catch {
        if (active) setError('Could not load invite details.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPreview();
    return () => {
      active = false;
    };
  }, [code]);

  const handleJoin = async () => {
    if (!session) {
      setPendingInviteCode(code);
      router.replace('/(auth)/login');
      return;
    }
    try {
      const groupId = await acceptInvite.mutateAsync(code);
      setPendingInviteCode(null);
      router.replace({ pathname: '/groups/[groupId]', params: { groupId } });
    } catch (err) {
      Alert.alert('Could not join', err instanceof Error ? err.message : 'Invite may have expired.');
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} contentContainerStyle={{ justifyContent: 'center' }}>
      <Card style={{ alignItems: 'center', padding: 28, gap: 14 }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Users size={28} color={colors.primary} />
        </View>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : error ? (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Invite Unavailable</Text>
            <Text style={{ fontSize: 14, color: colors.textMuted, textAlign: 'center' }}>{error}</Text>
            <Button title="Go Home" variant="outline" onPress={() => router.replace('/')} />
          </>
        ) : (
          <>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {preview?.invited_by_name} invited you to join
            </Text>
            <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
              {preview?.group_name}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {preview?.member_count} members · {preview?.currency}
            </Text>
            <Button
              title={session ? 'Join Group' : 'Sign In to Join'}
              size="lg"
              loading={acceptInvite.isPending}
              onPress={handleJoin}
              style={{ marginTop: 8 }}
            />
          </>
        )}
      </Card>
    </ScreenContainer>
  );
}
