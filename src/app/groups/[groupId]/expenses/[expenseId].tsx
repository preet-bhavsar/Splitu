import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Trash2 } from '@/components/ui/icons';
import { Avatar, Badge, Card, MoneyText, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useGroupMembers } from '@/features/groups/api';
import { useDeleteExpense, useExpenseDetail } from '@/features/expenses/api';
import { getSignedReceiptUrl } from '@/lib/storage';
import { formatBps } from '@/core/money';

export default function ExpenseDetailScreen() {
  const { groupId, expenseId } = useLocalSearchParams<{ groupId: string; expenseId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: expense, isLoading } = useExpenseDetail(expenseId, groupId);
  const { data: members } = useGroupMembers(groupId);
  const deleteExpense = useDeleteExpense(groupId);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  useEffect(() => {
    if (expense?.receipt_path) {
      void getSignedReceiptUrl(expense.receipt_path).then(setReceiptUrl);
    }
  }, [expense?.receipt_path]);

  const nameOf = (uid: string) =>
    uid === user?.id
      ? 'You'
      : (members?.find((m) => m.user_id === uid)?.profile?.display_name ?? 'Member');

  const canDelete =
    expense &&
    user &&
    (expense.created_by === user.id ||
      ['owner', 'admin'].includes(members?.find((m) => m.user_id === user.id)?.role ?? ''));

  const handleDelete = () => {
    Alert.alert('Delete expense?', 'Balances will be recalculated immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          deleteExpense.mutate(expenseId, {
            onSuccess: () => router.back(),
            onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Failed'),
          }),
      },
    ]);
  };

  if (isLoading || !expense) {
    return (
      <ScreenContainer contentContainerStyle={{ justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <ArrowLeft size={24} color={colors.text} />
        </Pressable>
        {canDelete ? (
          <Pressable onPress={handleDelete} hitSlop={10}>
            <Trash2 size={20} color={colors.negative} />
          </Pressable>
        ) : (
          <View style={{ width: 20 }} />
        )}
      </View>

      <Card variant="primary" style={{ marginBottom: 18 }}>
        <Badge label={expense.category?.name ?? 'Expense'} tone="positive" />
        <Text style={{ fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 10 }}>
          {expense.title}
        </Text>
        <MoneyText
          amountMinor={Number(expense.total_amount_minor)}
          currency={expense.currency}
          size="xl"
          style={{ color: '#FFFFFF', marginTop: 4 }}
        />
        <Text style={{ fontSize: 12, color: '#D1FAE5', marginTop: 6 }}>
          {expense.expense_date} · Split {expense.split_type} · v{expense.version}
        </Text>
      </Card>

      <SectionHeader title="Paid by" />
      <Card style={{ gap: 10, marginBottom: 16 }}>
        {(expense.payers ?? []).map((p) => (
          <View key={p.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={nameOf(p.user_id)} size={36} />
            <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: colors.text }}>
              {nameOf(p.user_id)}
            </Text>
            <MoneyText amountMinor={Number(p.paid_amount_minor)} currency={expense.currency} size="sm" />
          </View>
        ))}
      </Card>

      <SectionHeader title="Split breakdown" />
      <Card style={{ gap: 10, marginBottom: 16 }}>
        {(expense.splits ?? []).map((s) => (
          <View key={s.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={nameOf(s.user_id)} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                {nameOf(s.user_id)}
              </Text>
              {s.percentage_bps !== null ? (
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{formatBps(s.percentage_bps)}</Text>
              ) : s.shares ? (
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{s.shares} share(s)</Text>
              ) : null}
            </View>
            <MoneyText amountMinor={Number(s.owed_amount_minor)} currency={expense.currency} size="sm" />
          </View>
        ))}
      </Card>

      {expense.notes ? (
        <>
          <SectionHeader title="Notes" />
          <Card style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20 }}>{expense.notes}</Text>
          </Card>
        </>
      ) : null}

      {receiptUrl ? (
        <>
          <SectionHeader title="Receipt" />
          <Card padded={false} style={{ overflow: 'hidden' }}>
            <Image source={{ uri: receiptUrl }} style={{ width: '100%', height: 280 }} resizeMode="cover" />
          </Card>
        </>
      ) : null}
    </ScreenContainer>
  );
}
