import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, Check, X } from '@/components/ui/icons';
import { Avatar, Button, Card, Chip, Input, MoneyText, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useGroup, useGroupMembers } from '@/features/groups/api';
import { useCategories, useCreateExpense } from '@/features/expenses/api';
import { useExpenseDraftStore } from '@/stores/useExpenseDraftStore';
import { uploadReceiptImage } from '@/lib/storage';
import {
  formatMoney,
  getCurrencyConfig,
  parseAmountToMinor,
  parsePercentageToBps,
  splitByPercentage,
  splitByShares,
  splitEqual,
  splitExact,
  validatePayers,
  type SplitType,
} from '@/core/money';

const SPLIT_TABS: Array<{ key: SplitType; label: string }> = [
  { key: 'equal', label: 'Equal' },
  { key: 'exact', label: 'Exact' },
  { key: 'percentage', label: '%' },
  { key: 'shares', label: 'Shares' },
];

export default function AddExpenseScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: group } = useGroup(groupId);
  const { data: members } = useGroupMembers(groupId);
  const { data: categories } = useCategories(groupId);
  const createExpense = useCreateExpense();

  const draft = useExpenseDraftStore();
  const [saving, setSaving] = useState(false);

  const currency = group?.currency ?? 'INR';
  const currencySymbol = getCurrencyConfig(currency).symbol;

  useEffect(() => {
    if (members && members.length > 0 && user) {
      const ids = members.map((m) => m.user_id);
      const defaultPayer = ids.includes(user.id) ? user.id : ids[0];
      draft.reset(ids, defaultPayer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members?.length, user?.id]);

  const totalMinor = useMemo(
    () => parseAmountToMinor(draft.amountText, currency) ?? 0,
    [draft.amountText, currency],
  );

  // Live exact calculation preview using pure integer engine
  const splitPreview = useMemo(() => {
    if (totalMinor <= 0 || draft.splits.length === 0) return null;
    if (draft.splitType === 'equal') {
      return splitEqual(
        totalMinor,
        draft.splits.map((s) => ({ userId: s.userId, isIncluded: s.isIncluded })),
      );
    }
    if (draft.splitType === 'exact') {
      return splitExact(
        totalMinor,
        draft.splits.map((s) => ({
          userId: s.userId,
          isIncluded: s.isIncluded,
          amountMinor: parseAmountToMinor(s.exactText || '0', currency) ?? -1,
        })),
      );
    }
    if (draft.splitType === 'percentage') {
      return splitByPercentage(
        totalMinor,
        draft.splits.map((s) => ({
          userId: s.userId,
          isIncluded: s.isIncluded,
          percentageBps: parsePercentageToBps(s.percentText || '0') ?? -1,
        })),
      );
    }
    return splitByShares(
      totalMinor,
      draft.splits.map((s) => ({
        userId: s.userId,
        isIncluded: s.isIncluded,
        shares: s.sharesText,
      })),
    );
  }, [totalMinor, draft.splitType, draft.splits, currency]);

  const payerValidation = useMemo(() => {
    if (totalMinor <= 0) return null;
    if (!draft.isMultiPayer) {
      return draft.selectedPayerId ? { ok: true as const } : { ok: false as const, error: 'Select a payer', deltaMinor: 0 };
    }
    return validatePayers(
      totalMinor,
      draft.payers.map((p) => ({
        userId: p.userId,
        paidAmountMinor: parseAmountToMinor(p.amountText || '0', currency) ?? -1,
      })),
    );
  }, [totalMinor, draft.isMultiPayer, draft.selectedPayerId, draft.payers, currency]);

  const memberName = (userId: string) =>
    members?.find((m) => m.user_id === userId)?.profile?.display_name ?? 'Member';

  const handlePickReceipt = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      allowsEditing: false,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      draft.setField('receiptLocalUri', res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    const trimmedTitle = draft.title.trim();
    if (!trimmedTitle) {
      Alert.alert('Missing title', 'Enter a short description for this expense.');
      return;
    }
    if (totalMinor <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    if (!splitPreview || !splitPreview.ok) {
      Alert.alert('Check split', splitPreview?.error ?? 'Splits do not match the total.');
      return;
    }
    if (!payerValidation || !payerValidation.ok) {
      Alert.alert('Check payers', payerValidation?.error ?? 'Payer amounts must equal total.');
      return;
    }

    setSaving(true);
    try {
      let receiptPath: string | null = null;
      if (draft.receiptLocalUri) {
        receiptPath = await uploadReceiptImage(groupId, `draft_${Date.now()}`, draft.receiptLocalUri);
      }

      const payersPayload = draft.isMultiPayer
        ? draft.payers
            .map((p) => ({
              user_id: p.userId,
              paid_amount_minor: parseAmountToMinor(p.amountText || '0', currency) ?? 0,
            }))
            .filter((p) => p.paid_amount_minor > 0)
        : [{ user_id: draft.selectedPayerId!, paid_amount_minor: totalMinor }];

      await createExpense.mutateAsync({
        groupId,
        title: trimmedTitle,
        totalAmountMinor: totalMinor,
        splitType: draft.splitType,
        payers: payersPayload,
        splits: splitPreview.splits.map((s) => ({
          user_id: s.userId,
          owed_amount_minor: s.owedAmountMinor,
          percentage_bps: s.percentageBps,
          shares: s.shares,
          is_included: s.isIncluded,
        })),
        categoryId: draft.categoryId,
        expenseDate: draft.expenseDate,
        notes: draft.notes.trim() || null,
        receiptPath,
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (err) {
      Alert.alert('Could not save expense', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scroll edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <X size={24} color={colors.text} />
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Add Expense</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Hero Amount Input */}
      <Card style={[styles.amountCard, { borderColor: colors.primary }]}>
        <Text style={{ fontSize: 32, fontWeight: '700', color: colors.primary }}>{currencySymbol}</Text>
        <TextInput
          placeholder="0.00"
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
          value={draft.amountText}
          onChangeText={(t) => draft.setField('amountText', t)}
          style={[styles.amountInput, { color: colors.text }]}
          autoFocus
        />
      </Card>

      <Input
        label="Description"
        placeholder="e.g. Dinner at Fisherman's Wharf"
        value={draft.title}
        onChangeText={(t) => draft.setField('title', t)}
      />

      {/* Category Pills */}
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 }}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(categories ?? []).map((cat) => (
            <Chip
              key={cat.id}
              label={cat.name}
              selected={draft.categoryId === cat.id}
              onPress={() => draft.setField('categoryId', draft.categoryId === cat.id ? null : cat.id)}
            />
          ))}
        </View>
      </ScrollView>

      {/* Payer Selection */}
      <SectionHeader title="Paid by" />
      <Card style={{ marginBottom: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 14, color: colors.text, fontWeight: '600' }}>Multiple people paid</Text>
          <Switch
            value={draft.isMultiPayer}
            onValueChange={(v) => draft.setField('isMultiPayer', v)}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        {!draft.isMultiPayer ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(members ?? []).map((m) => (
                <Chip
                  key={m.user_id}
                  label={m.user_id === user?.id ? 'You' : (m.profile?.display_name ?? 'Member')}
                  selected={draft.selectedPayerId === m.user_id}
                  onPress={() => draft.setField('selectedPayerId', m.user_id)}
                />
              ))}
            </View>
          </ScrollView>
        ) : (
          <View style={{ gap: 8 }}>
            {draft.payers.map((p) => (
              <View key={p.userId} style={styles.splitRow}>
                <Avatar name={memberName(p.userId)} size={32} />
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.text }}>
                  {p.userId === user?.id ? 'You' : memberName(p.userId)}
                </Text>
                <TextInput
                  placeholder="0.00"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={p.amountText}
                  onChangeText={(val) => draft.updatePayerAmount(p.userId, val)}
                  style={[styles.inlineInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                />
              </View>
            ))}
            {payerValidation && !payerValidation.ok && totalMinor > 0 ? (
              <Text style={{ color: colors.negative, fontSize: 12, fontWeight: '600' }}>
                {payerValidation.error} (delta: {formatMoney(Math.abs(payerValidation.deltaMinor), currency)})
              </Text>
            ) : null}
          </View>
        )}
      </Card>

      {/* Split Editor */}
      <SectionHeader title="Split Method" />
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {SPLIT_TABS.map((t) => (
          <Chip
            key={t.key}
            label={t.label}
            selected={draft.splitType === t.key}
            onPress={() => draft.setField('splitType', t.key)}
          />
        ))}
      </View>

      <Card style={{ gap: 10, marginBottom: 16 }}>
        {draft.splits.map((s) => {
          const calculated = splitPreview?.ok
            ? splitPreview.splits.find((x) => x.userId === s.userId)?.owedAmountMinor ?? 0
            : 0;
          return (
            <View key={s.userId} style={styles.splitRow}>
              <Pressable
                onPress={() => draft.toggleSplitMember(s.userId)}
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: s.isIncluded ? colors.primary : 'transparent',
                    borderColor: s.isIncluded ? colors.primary : colors.border,
                  },
                ]}
              >
                {s.isIncluded ? <Check size={14} color="#FFFFFF" /> : null}
              </Pressable>
              <Avatar name={memberName(s.userId)} size={32} />
              <Text
                style={{
                  flex: 1,
                  fontSize: 14,
                  fontWeight: '600',
                  color: s.isIncluded ? colors.text : colors.textMuted,
                }}
              >
                {s.userId === user?.id ? 'You' : memberName(s.userId)}
              </Text>

              {draft.splitType === 'equal' ? (
                <MoneyText amountMinor={calculated} currency={currency} size="sm" />
              ) : draft.splitType === 'exact' ? (
                <TextInput
                  editable={s.isIncluded}
                  placeholder="0.00"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={s.exactText}
                  onChangeText={(val) => draft.updateSplitEntry(s.userId, { exactText: val })}
                  style={[styles.inlineInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background, opacity: s.isIncluded ? 1 : 0.4 }]}
                />
              ) : draft.splitType === 'percentage' ? (
                <TextInput
                  editable={s.isIncluded}
                  placeholder="%"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={s.percentText}
                  onChangeText={(val) => draft.updateSplitEntry(s.userId, { percentText: val })}
                  style={[styles.inlineInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background, opacity: s.isIncluded ? 1 : 0.4 }]}
                />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TextInput
                    editable={s.isIncluded}
                    placeholder="1"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    value={s.sharesText}
                    onChangeText={(val) => draft.updateSplitEntry(s.userId, { sharesText: val })}
                    style={[styles.inlineInput, { width: 64, color: colors.text, borderColor: colors.border, backgroundColor: colors.background, opacity: s.isIncluded ? 1 : 0.4 }]}
                  />
                  {splitPreview?.ok ? (
                    <MoneyText amountMinor={calculated} currency={currency} size="sm" />
                  ) : null}
                </View>
              )}
            </View>
          );
        })}

        {splitPreview && !splitPreview.ok ? (
          <Text style={{ color: colors.negative, fontSize: 12, fontWeight: '600', marginTop: 4 }}>
            {splitPreview.error}
            {splitPreview.deltaMinor !== undefined
              ? ` (${splitPreview.deltaMinor > 0 ? 'left' : 'over'}: ${formatMoney(Math.abs(splitPreview.deltaMinor), currency)})`
              : ''}
            {splitPreview.deltaBps !== undefined
              ? ` (${(Math.abs(splitPreview.deltaBps) / 100).toFixed(2)}% ${splitPreview.deltaBps > 0 ? 'left' : 'over'})`
              : ''}
          </Text>
        ) : null}
      </Card>

      <Input
        label="Notes (optional)"
        placeholder="Add any extra context"
        value={draft.notes}
        onChangeText={(t) => draft.setField('notes', t)}
        multiline
      />

      <Button
        title={draft.receiptLocalUri ? 'Receipt Attached (Change)' : 'Attach Receipt Photo (Optional)'}
        variant="outline"
        leftIcon={<Camera size={18} color={colors.text} />}
        onPress={handlePickReceipt}
        style={{ marginBottom: 16 }}
      />

      <Button
        title="Save Expense"
        size="lg"
        loading={saving}
        disabled={totalMinor <= 0 || !splitPreview?.ok || !payerValidation?.ok}
        onPress={handleSave}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 18,
    paddingVertical: 20,
    borderWidth: 1.5,
  },
  amountInput: {
    fontSize: 38,
    fontWeight: '800',
    minWidth: 120,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineInput: {
    width: 96,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
