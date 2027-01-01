import React, { useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { Copy, Share2, X } from '@/components/ui/icons';
import { Button, Card, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useCreateGroupInvite, useGroup } from '@/features/groups/api';

export default function InviteFriendsScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { data: group } = useGroup(groupId);
  const createInvite = useCreateGroupInvite(groupId);
  const [invite, setInvite] = useState<{ code: string; expires_at: string } | null>(null);

  const inviteUrl = invite ? `splittu://join/${invite.code}` : '';

  const handleGenerate = async () => {
    try {
      const res = await createInvite.mutateAsync({ ttlHours: 168, maxUses: 25 });
      setInvite({ code: res.code, expires_at: res.expires_at });
    } catch (err) {
      Alert.alert('Could not create invite', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleCopy = async () => {
    if (!invite) return;
    await Clipboard.setStringAsync(invite.code);
    Alert.alert('Copied', `Invite code ${invite.code} copied to clipboard.`);
  };

  const handleShare = async () => {
    if (!invite) return;
    await Share.share({
      message: `Join "${group?.name ?? 'our group'}" on Splittu!\nInvite code: ${invite.code}\nLink: ${inviteUrl}`,
    });
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>Invite Friends</Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <X size={24} color={colors.text} />
        </Pressable>
      </View>

      <Text style={{ fontSize: 14, color: colors.textMuted, marginBottom: 20 }}>
        Generate a secure, expiring invite code or QR code for "{group?.name ?? 'your group'}". Codes are stored hashed on the server.
      </Text>

      {invite ? (
        <Card style={{ alignItems: 'center', padding: 24, gap: 16 }}>
          <View style={{ backgroundColor: '#FFFFFF', padding: 14, borderRadius: 16 }}>
            <QRCode value={inviteUrl} size={170} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>INVITE CODE</Text>
            <Text style={{ fontSize: 28, fontWeight: '800', color: colors.primary, letterSpacing: 3, marginTop: 4 }}>
              {invite.code}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>
              Expires {new Date(invite.expires_at).toLocaleDateString()}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
            <Button
              title="Copy Code"
              variant="secondary"
              leftIcon={<Copy size={16} color={colors.primaryText} />}
              onPress={handleCopy}
              style={{ flex: 1 }}
            />
            <Button
              title="Share"
              leftIcon={<Share2 size={16} color="#FFFFFF" />}
              onPress={handleShare}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : (
        <Card style={{ alignItems: 'center', padding: 28 }}>
          <Text style={{ fontSize: 15, color: colors.textMuted, textAlign: 'center', marginBottom: 16 }}>
            Tap below to generate a fresh invite link valid for 7 days (up to 25 members).
          </Text>
          <Button
            title="Generate Invite Link"
            loading={createInvite.isPending}
            onPress={handleGenerate}
          />
        </Card>
      )}
    </ScreenContainer>
  );
}
