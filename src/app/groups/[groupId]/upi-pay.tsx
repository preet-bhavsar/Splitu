import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { ArrowLeft, CheckCircle2, Copy, ExternalLink, ShieldAlert } from '@/components/ui/icons';
import { Avatar, Button, Card, Input, MoneyText, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRecordSettlement } from '@/features/settlements/api';
import { usePendingUpiStore } from '@/stores/usePendingUpiStore';
import { buildUpiUri, generateUpiRef, isValidUpiId } from '@/core/upi/upi';
import { minorToPlainDecimal } from '@/core/money';

export default function UpiPayScreen() {
  const params = useLocalSearchParams<{
    groupId: string;
    toUserId: string;
    toUserName: string;
    toVpa: string;
    amountMinor: string;
    note?: string;
    returned?: string;
  }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const recordSettlement = useRecordSettlement();
  const setActiveIntent = usePendingUpiStore((s) => s.setActiveIntent);
  const activeIntent = usePendingUpiStore((s) => s.activeIntent);

  const amountMinor = Math.max(0, Number(params.amountMinor ?? 0));
  const [vpaInput, setVpaInput] = useState(params.toVpa ?? '');
  const [utr, setUtr] = useState('');
  const [showConfirmPrompt, setShowConfirmPrompt] = useState(params.returned === '1');
  const [upiRef] = useState(() => activeIntent?.upiRefTr ?? generateUpiRef('SPL'));

  const validVpa = isValidUpiId(vpaInput);
  const upiUri = useMemo(() => {
    if (!validVpa || amountMinor <= 0) return null;
    try {
      return buildUpiUri({
        vpa: vpaInput,
        payeeName: params.toUserName ?? 'Splittu User',
        amountMinor,
        note: params.note || 'Splittu Settlement',
        transactionRef: upiRef,
      });
    } catch {
      return null;
    }
  }, [validVpa, vpaInput, params.toUserName, amountMinor, params.note, upiRef]);

  const handleLaunchUpi = async () => {
    if (!upiUri || !user) return;
    setActiveIntent({
      groupId: params.groupId,
      fromUserId: user.id,
      toUserId: params.toUserId,
      toUserName: params.toUserName,
      toVpa: vpaInput.trim(),
      amountMinor,
      upiRefTr: upiRef,
      note: params.note ?? 'Splittu Settlement',
      launchedAt: Date.now(),
    });
    try {
      const supported = await Linking.canOpenURL(upiUri);
      if (!supported) {
        Alert.alert(
          'No UPI app detected',
          'Scan the QR code from another phone or copy the UPI ID and amount to pay manually.',
        );
        return;
      }
      await Linking.openURL(upiUri);
      setShowConfirmPrompt(true);
    } catch {
      Alert.alert('Could not open UPI app', 'Use the QR code or copy the UPI ID below.');
    }
  };

  const handleRecordPaid = async () => {
    if (!user) return;
    try {
      await recordSettlement.mutateAsync({
        groupId: params.groupId,
        fromUserId: user.id,
        toUserId: params.toUserId,
        amountMinor,
        method: 'upi',
        upiRefTr: upiRef,
        upiUtr: utr.trim() || null,
        note: params.note || null,
      });
      setActiveIntent(null);
      Alert.alert(
        'Payment recorded as pending',
        `${params.toUserName} has been notified to confirm receipt.`,
        [{ text: 'Done', onPress: () => router.replace({ pathname: '/groups/[groupId]', params: { groupId: params.groupId } }) }],
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save settlement.');
    }
  };

  const copy = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied', `${label} copied to clipboard.`);
  };

  return (
    <ScreenContainer scroll>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ marginBottom: 14 }}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>

      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>UPI Payment</Text>
      <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 16 }}>
        Verify recipient name & UPI ID carefully before paying.
      </Text>

      {/* Recipient verification card */}
      <Card style={{ alignItems: 'center', padding: 22, gap: 10, marginBottom: 16 }}>
        <Avatar name={params.toUserName ?? 'User'} size={54} />
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
          {params.toUserName}
        </Text>
        <MoneyText amountMinor={amountMinor} currency="INR" size="xl" colored={false} />

        {upiUri ? (
          <View style={{ backgroundColor: '#FFFFFF', padding: 14, borderRadius: 16, marginTop: 8 }}>
            <QRCode value={upiUri} size={168} />
          </View>
        ) : (
          <Card variant="muted" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}>
            <ShieldAlert size={18} color={colors.warning} />
            <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }}>
              Enter a valid recipient UPI ID below to generate the payment link and QR code.
            </Text>
          </Card>
        )}
      </Card>

      <Input
        label="Recipient UPI ID (VPA)"
        placeholder="e.g. priya@okicici"
        autoCapitalize="none"
        autoCorrect={false}
        value={vpaInput}
        onChangeText={setVpaInput}
        error={vpaInput && !validVpa ? 'Invalid UPI ID format' : undefined}
      />

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <Button
          title="Copy VPA"
          variant="outline"
          size="sm"
          leftIcon={<Copy size={14} color={colors.text} />}
          onPress={() => copy(vpaInput, 'UPI ID')}
          disabled={!validVpa}
          style={{ flex: 1 }}
        />
        <Button
          title="Copy Amount"
          variant="outline"
          size="sm"
          leftIcon={<Copy size={14} color={colors.text} />}
          onPress={() => copy(minorToPlainDecimal(amountMinor, 'INR'), 'Amount')}
          style={{ flex: 1 }}
        />
      </View>

      <Button
        title="Pay with UPI App"
        size="lg"
        disabled={!upiUri}
        leftIcon={<ExternalLink size={18} color="#FFFFFF" />}
        onPress={handleLaunchUpi}
        style={{ marginBottom: 18 }}
      />

      {/* Two-step verification prompt */}
      <Card
        style={{
          backgroundColor: showConfirmPrompt ? colors.primarySoft : colors.surface,
          borderColor: showConfirmPrompt ? colors.primary : colors.border,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={20} color={colors.primary} />
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            Completed the payment?
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 18 }}>
          Personal UPI apps do not notify Splittu automatically. Mark it paid below so {params.toUserName} can confirm receipt.
        </Text>
        <Input
          label="UTR / Reference No. (optional)"
          placeholder="12-digit UPI transaction ref"
          value={utr}
          onChangeText={setUtr}
        />
        <Button
          title="I Have Paid — Record Pending"
          variant="secondary"
          loading={recordSettlement.isPending}
          onPress={handleRecordPaid}
        />
      </Card>
    </ScreenContainer>
  );
}
