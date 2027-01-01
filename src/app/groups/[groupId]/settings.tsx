import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Archive, ArrowLeft } from '@/components/ui/icons';
import { Avatar, Badge, Card, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useArchiveGroup, useGroup, useGroupMembers } from '@/features/groups/api';

export default function GroupSettingsScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: group } = useGroup(groupId);
  const { data: members } = useGroupMembers(groupId);
  const archiveGroup = useArchiveGroup(groupId);

  const myRole = members?.find((m) => m.user_id === user?.id)?.role;
  const isAdmin = myRole === 'owner' || myRole === 'admin';

  const handleArchive = () => {
    Alert.alert(
      'Archive group?',
      'Archived groups are hidden from your dashboard but retain all expense history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: () =>
            archiveGroup.mutate(undefined, {
              onSuccess: () => router.replace('/(tabs)/groups'),
              onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Failed'),
            }),
        },
      ],
    );
  };

  return (
    <ScreenContainer scroll>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ marginBottom: 16 }}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 6 }}>
        Group Settings
      </Text>
      <Text style={{ fontSize: 14, color: colors.textMuted, marginBottom: 20 }}>
        {group?.name} · {group?.currency}
      </Text>

      <SectionHeader title={`Members (${members?.length ?? 0})`} />
      <View style={{ gap: 10, marginBottom: 24 }}>
        {(members ?? []).map((m) => (
          <Card key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={m.profile?.display_name ?? 'Member'} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                {m.profile?.display_name ?? 'Member'}
                {m.user_id === user?.id ? ' (You)' : ''}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {m.profile?.upi_id ?? m.profile?.email ?? ''}
              </Text>
            </View>
            <Badge label={m.role} tone={m.role === 'owner' ? 'positive' : 'neutral'} />
          </Card>
        ))}
      </View>

      {isAdmin && !group?.archived_at ? (
        <Pressable onPress={handleArchive}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Archive size={18} color={colors.negative} />
            <Text style={{ color: colors.negative, fontWeight: '700', fontSize: 15 }}>Archive Group</Text>
          </Card>
        </Pressable>
      ) : null}
    </ScreenContainer>
  );
}
