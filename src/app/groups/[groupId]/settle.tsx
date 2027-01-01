import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from '@/components/ui/icons';
import { Avatar, Button, Card, Chip, Input, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useGroup, useGroupBalances } from '@/features/groups/api';
import { useRecordSettlement } from '@/features/settlements/api';
import { parseAmountToMinor } from '@/core/money';
import type { SettlementMethod } from '@/types/database.types';

const METHODS: Array<{ key: SettlementMethod; label: string }> = [
  { key: 'upi', label: 'UPI' },
  { key: 'cash', label: 'Cash' },
  { key: 'bank', label: 'Bank' },
  { key: 'other', label: 'Other' },
];

export default function SettleUpScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: group } = useGroup(groupId);
  const { data: balances } = useGroupBalances(groupId);
  const recordSettlement = useRecordSettlement();

  const others = (balances ?? []).filter((b) => b.user_id !== user?.id);
  const [selectedUserId, setSelectedUserId] = useState<string>(others[0]?.user_id ?? '');
  const [amountText, setAmountText] = useState('');
  const [method, setMethod] = useState<SettlementMethod>('upi');
  const [note, setNote] = useState('');

  const currency = group?.currency ?? 'INR';
  const target = others.find((o) => o.user_id === selectedUserId) ?? others[0];

  const handleContinue = async () => {
    if (!user || !target) return;
    const amountMinor = parseAmountToMinor(amountText, currency);
    if (!amountMinor || amountMinor <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero (full or partial).');
      return;
    }

    if (method === 'upi') {
      router.push({
        pathname: '/groups/[groupId]/upi-pay',
        params: {
          groupId,
          toUserId: target.user_id,
          toUserName: target.display_name,
          toVpa: target.upi_id ?? '',
          amountMinor: String(amountMinor),
          note: note.trim(),
        },
      });
      return;
    }

    try {
      await recordSettlement.mutateAsync({
        groupId,
        fromUserId: user.id,
        toUserId: target.user_id,
        amountMinor,
        method,
        note: note.trim() || null,
      });
      Alert.alert(
        'Settlement recorded',
        `${target.display_name} will be notified to confirm receipt.`,
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not record settlement.');
    }
  };

  return (
    <ScreenContainer scroll>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ marginBottom: 16 }}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 6 }}>
        Settle Up
      </Text>
      <Text style={{ fontSize: 14, color: colors.textMuted, marginBottom: 18 }}>
        Pay a full or partial amount. Settlements stay pending until confirmed by the recipient.
      </Text>

      <SectionHeader title="Who are you paying?" />
      <View style={{ gap: 8, marginBottom: 18 }}>
        {others.map((member) => {
          const selected = (target?.user_id ?? '') === member.user_id;
          return (
            <Pressable key={member.user_id} onPress={() => setSelectedUserId(member.user_id)}>
              <Card
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderColor: selected ? colors.primary : colors.border,
                  borderWidth: selected ? 2 : 1,
                }}
              >
                <Avatar name={member.display_name} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    {member.display_name}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {member.upi_id ? `UPI: ${member.upi_id}` : 'No UPI ID set'}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Input
        label={`Amount (${currency})`}
        placeholder="Enter full or partial amount"
        keyboardType="decimal-pad"
        value={amountText}
        onChangeText={setAmountText}
      />

      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>
        Payment Method
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        {METHODS.map((m) => (
          <Chip key={m.key} label={m.label} selected={method === m.key} onPress={() => setMethod(m.key)} />
        ))}
      </View>

      <Input
        label="Note (optional)"
        placeholder="e.g. Partial settlement for stay"
        value={note}
        onChangeText={setNote}
      />

      <Button
        title={method === 'upi' ? 'Continue to UPI Pay' : 'Record Settlement'}
        size="lg"
        loading={recordSettlement.isPending}
        onPress={handleContinue}
      />
    </ScreenContainer>
  );
}
