import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Plus,
  Receipt,
  Settings,
  UserPlus,
  X,
} from '@/components/ui/icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  MoneyText,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  useGroup,
  useGroupBalances,
  useToggleSimplifyDebts,
} from '@/features/groups/api';
import { useGroupExpenses } from '@/features/expenses/api';
import { useGroupSettlements, useRespondSettlement } from '@/features/settlements/api';
import { useGroupRealtime } from '@/features/groups/useGroupRealtime';
import { computePairwiseDebts, simplifyDebts } from '@/core/money';

type GroupTab = 'balances' | 'expenses' | 'settlements';

export default function GroupDetailScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [tab, setTab] = useState<GroupTab>('balances');

  useGroupRealtime(groupId);

  const { data: group, refetch: refetchGroup } = useGroup(groupId);
  const { data: balances, isRefetching, refetch: refetchBalances } = useGroupBalances(groupId);
  const { data: expenses, refetch: refetchExpenses } = useGroupExpenses(groupId);
  const { data: settlements, refetch: refetchSettlements } = useGroupSettlements(groupId);
  const toggleSimplify = useToggleSimplifyDebts(groupId);
  const respondSettlement = useRespondSettlement(groupId);

  const nameMap = useMemo(() => {
    const map = new Map<string, { name: string; upiId: string | null }>();
    for (const b of balances ?? []) {
      map.set(b.user_id, { name: b.display_name, upiId: b.upi_id });
    }
    return map;
  }, [balances]);

  const debtEdges = useMemo(() => {
    if (!balances) return [];
    if (group?.simplify_debts ?? true) {
      const netMap = new Map<string, number>();
      for (const b of balances) netMap.set(b.user_id, Number(b.net_balance_minor));
      try {
        return simplifyDebts(netMap);
      } catch {
        return [];
      }
    }
    return computePairwiseDebts(
      (expenses ?? []).map((e) => ({
        totalAmountMinor: Number(e.total_amount_minor),
        payers: (e.payers ?? []).map((p) => ({
          userId: p.user_id,
          paidAmountMinor: Number(p.paid_amount_minor),
        })),
        splits: (e.splits ?? []).map((s) => ({
          userId: s.user_id,
          owedAmountMinor: Number(s.owed_amount_minor),
        })),
      })),
      (settlements ?? []).map((s) => ({
        fromUserId: s.from_user_id,
        toUserId: s.to_user_id,
        amountMinor: Number(s.amount_minor),
        status: s.status,
      })),
    );
  }, [balances, expenses, settlements, group?.simplify_debts]);

  const myBalance = (balances ?? []).find((b) => b.user_id === user?.id)?.net_balance_minor ?? 0;
  const currency = group?.currency ?? 'INR';

  const onRefreshAll = () => {
    void Promise.all([refetchGroup(), refetchBalances(), refetchExpenses(), refetchSettlements()]);
  };

  const handleSettlementAction = (settlementId: string, action: 'confirm' | 'reject' | 'cancel') => {
    respondSettlement.mutate(
      { settlementId, action },
      {
        onError: (err) => Alert.alert('Action failed', err instanceof Error ? err.message : 'Try again.'),
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenContainer
        scroll
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefreshAll} tintColor={colors.primary} />}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <ArrowLeft size={24} color={colors.text} />
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              onPress={() => router.push({ pathname: '/groups/[groupId]/invite', params: { groupId } })}
              style={[styles.topBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <UserPlus size={18} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/groups/[groupId]/settings', params: { groupId } })}
              style={[styles.topBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Settings size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 12 }}>
          {group?.name ?? 'Loading…'}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2, textTransform: 'capitalize' }}>
          {group?.type ?? ''} · {currency} · {balances?.length ?? 0} members
        </Text>

        {/* My net card */}
        <Card variant="primary" style={{ marginTop: 16 }}>
          <Text style={{ color: '#D1FAE5', fontSize: 13, fontWeight: '600' }}>Your balance in this group</Text>
          <MoneyText
            amountMinor={Number(myBalance)}
            currency={currency}
            showSign
            size="xl"
            style={{ color: '#FFFFFF', marginTop: 4 }}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Button
              title="Settle Up"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowRightLeft size={16} color={colors.primaryText} />}
              onPress={() => router.push({ pathname: '/groups/[groupId]/settle', params: { groupId } })}
              style={{ flex: 1, backgroundColor: '#FFFFFF' }}
            />
            <Button
              title="Invite"
              variant="outline"
              size="sm"
              leftIcon={<UserPlus size={16} color="#FFFFFF" />}
              onPress={() => router.push({ pathname: '/groups/[groupId]/invite', params: { groupId } })}
              style={{ flex: 1, borderColor: 'rgba(255,255,255,0.4)' }}
            />
          </View>
        </Card>

        {/* Segmented tabs */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 14 }}>
          <Chip label="Balances" selected={tab === 'balances'} onPress={() => setTab('balances')} />
          <Chip
            label={`Expenses (${expenses?.length ?? 0})`}
            selected={tab === 'expenses'}
            onPress={() => setTab('expenses')}
          />
          <Chip
            label={`Settlements (${settlements?.length ?? 0})`}
            selected={tab === 'settlements'}
            onPress={() => setTab('settlements')}
          />
        </View>

        {/* BALANCES TAB */}
        {tab === 'balances' ? (
          <View style={{ gap: 12 }}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Simplify Debts</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                  Fewer payments while preserving exact net balances.
                </Text>
              </View>
              <Switch
                value={group?.simplify_debts ?? true}
                onValueChange={(v) => toggleSimplify.mutate(v)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </Card>

            <SectionHeader title="Suggested Repayments" />
            {debtEdges.length === 0 ? (
              <Card>
                <EmptyState
                  title="All settled up!"
                  description="No one owes anything in this group right now."
                />
              </Card>
            ) : (
              debtEdges.map((edge) => {
                const fromName = edge.fromUserId === user?.id ? 'You' : (nameMap.get(edge.fromUserId)?.name ?? 'Member');
                const toInfo = nameMap.get(edge.toUserId);
                const toName = edge.toUserId === user?.id ? 'you' : (toInfo?.name ?? 'Member');
                const iOwe = edge.fromUserId === user?.id;
                return (
                  <Card key={`${edge.fromUserId}-${edge.toUserId}`} style={styles.edgeCard}>
                    <Avatar name={toInfo?.name ?? fromName} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                        {fromName} owes {toName}
                      </Text>
                      <MoneyText
                        amountMinor={iOwe ? -edge.amountMinor : edge.amountMinor}
                        currency={currency}
                        colored={iOwe || edge.toUserId === user?.id}
                      />
                    </View>
                    {iOwe ? (
                      <Button
                        title="Pay"
                        size="sm"
                        fullWidth={false}
                        onPress={() =>
                          router.push({
                            pathname: '/groups/[groupId]/upi-pay',
                            params: {
                              groupId,
                              toUserId: edge.toUserId,
                              toUserName: toInfo?.name ?? 'Member',
                              toVpa: toInfo?.upiId ?? '',
                              amountMinor: String(edge.amountMinor),
                            },
                          })
                        }
                      />
                    ) : null}
                  </Card>
                );
              })
            )}

            <SectionHeader title="Member Breakdown" />
            {(balances ?? []).map((member) => (
              <Card key={member.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar name={member.display_name} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                    {member.display_name}
                    {member.user_id === user?.id ? ' (You)' : ''}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                    Paid {Math.round(Number(member.total_paid_minor) / 100)} · Share {Math.round(Number(member.total_owed_minor) / 100)}
                  </Text>
                </View>
                <MoneyText
                  amountMinor={Number(member.net_balance_minor)}
                  currency={currency}
                  colored
                  showSign
                  size="sm"
                />
              </Card>
            ))}
          </View>
        ) : null}

        {/* EXPENSES TAB */}
        {tab === 'expenses' ? (
          <View style={{ gap: 10 }}>
            {(expenses ?? []).length === 0 ? (
              <Card>
                <EmptyState
                  icon={<Receipt size={26} color={colors.primary} />}
                  title="No expenses yet"
                  description="Tap Add Expense below to log your first shared bill."
                  actionTitle="Add Expense"
                  onAction={() => router.push({ pathname: '/groups/[groupId]/add-expense', params: { groupId } })}
                />
              </Card>
            ) : (
              (expenses ?? []).map((exp) => {
                const payerSummary =
                  (exp.payers?.length ?? 0) === 1
                    ? nameMap.get(exp.payers![0].user_id)?.name ?? 'Someone'
                    : `${exp.payers?.length ?? 0} people`;
                return (
                  <Pressable
                    key={exp.id}
                    onPress={() =>
                      router.push({
                        pathname: '/groups/[groupId]/expenses/[expenseId]',
                        params: { groupId, expenseId: exp.id },
                      })
                    }
                  >
                    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={[styles.expIcon, { backgroundColor: colors.primarySoft }]}>
                        <Receipt size={18} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                          {exp.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                          Paid by {payerSummary} · {exp.split_type} · {exp.expense_date}
                        </Text>
                      </View>
                      <MoneyText amountMinor={Number(exp.total_amount_minor)} currency={currency} size="sm" />
                    </Card>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {/* SETTLEMENTS TAB */}
        {tab === 'settlements' ? (
          <View style={{ gap: 10 }}>
            {(settlements ?? []).length === 0 ? (
              <Card>
                <EmptyState
                  icon={<ArrowRightLeft size={26} color={colors.primary} />}
                  title="No settlements recorded"
                  description="Record cash, bank, or UPI repayments here."
                />
              </Card>
            ) : (
              (settlements ?? []).map((st) => {
                const fromName = nameMap.get(st.from_user_id)?.name ?? 'Member';
                const toName = nameMap.get(st.to_user_id)?.name ?? 'Member';
                const canConfirm = st.status === 'pending' && st.to_user_id === user?.id;
                const tone =
                  st.status === 'confirmed'
                    ? 'positive'
                    : st.status === 'pending'
                      ? 'warning'
                      : 'negative';
                return (
                  <Card key={st.id} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                          {fromName} → {toName}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2, textTransform: 'uppercase' }}>
                          {st.method}
                          {st.upi_utr ? ` · UTR ${st.upi_utr}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <MoneyText amountMinor={Number(st.amount_minor)} currency={currency} size="sm" />
                        <Badge label={st.status} tone={tone} />
                      </View>
                    </View>

                    {canConfirm ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button
                          title="Confirm Received"
                          size="sm"
                          leftIcon={<Check size={15} color="#FFFFFF" />}
                          onPress={() => handleSettlementAction(st.id, 'confirm')}
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="Not Received"
                          variant="outline"
                          size="sm"
                          leftIcon={<X size={15} color={colors.text} />}
                          onPress={() => handleSettlementAction(st.id, 'reject')}
                          style={{ flex: 1 }}
                        />
                      </View>
                    ) : null}
                  </Card>
                );
              })
            )}
          </View>
        ) : null}
      </ScreenContainer>

      {/* Sticky Add Expense FAB */}
      <Pressable
        onPress={() => router.push({ pathname: '/groups/[groupId]/add-expense', params: { groupId } })}
        style={[styles.fab, { backgroundColor: colors.primary }]}
      >
        <Plus size={20} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>Add Expense</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  expIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    height: 52,
    borderRadius: 26,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
});
