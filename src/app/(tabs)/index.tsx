import React from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, Bell, Plus, Users } from '@/components/ui/icons';
import { Badge, Button, Card, EmptyState, MoneyText, ScreenContainer, SectionHeader } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useDashboardSummary } from '@/features/groups/api';
import { useNotifications } from '@/features/notifications/api';

export default function DashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { profile } = useAuth();
  const { data: summary, isLoading, refetch, isRefetching } = useDashboardSummary();
  const { data: notifications } = useNotifications();

  const unreadCount = (notifications ?? []).filter((n) => !n.read_at).length;
  const primaryTotal = summary?.currency_totals?.[0] ?? {
    currency: profile?.default_currency ?? 'INR',
    owed_to_you_minor: 0,
    you_owe_minor: 0,
    net_minor: 0,
  };

  return (
    <ScreenContainer
      scroll
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={{ fontSize: 13, color: colors.textMuted, fontWeight: '500' }}>Welcome back</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.4 }}>
            {profile?.display_name?.split(' ')[0] ?? 'Friend'}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/notifications')}
          style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Bell size={20} color={colors.text} />
          {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: colors.negative }]} /> : null}
        </Pressable>
      </View>

      {/* Net Balance Hero Card */}
      <Card variant="primary" style={{ marginTop: 18, padding: 20 }}>
        <Text style={{ color: '#D1FAE5', fontSize: 13, fontWeight: '600' }}>Overall net balance</Text>
        <MoneyText
          amountMinor={primaryTotal.net_minor}
          currency={primaryTotal.currency}
          showSign
          size="xl"
          style={{ color: '#FFFFFF', marginTop: 6 }}
        />
        <Text style={{ color: '#ECFDF5', fontSize: 13, marginTop: 4 }}>
          {primaryTotal.net_minor > 0
            ? 'Overall, friends owe you'
            : primaryTotal.net_minor < 0
              ? 'Overall, you owe friends'
              : 'You are all settled up!'}
        </Text>

        <View style={styles.heroSplit}>
          <View style={styles.heroMetric}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ArrowDownLeft size={14} color="#A7F3D0" />
              <Text style={{ color: '#D1FAE5', fontSize: 12, fontWeight: '600' }}>Owed to you</Text>
            </View>
            <MoneyText
              amountMinor={primaryTotal.owed_to_you_minor}
              currency={primaryTotal.currency}
              style={{ color: '#FFFFFF', marginTop: 3 }}
            />
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroMetric}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ArrowUpRight size={14} color="#FECDD3" />
              <Text style={{ color: '#FFE4E6', fontSize: 12, fontWeight: '600' }}>You owe</Text>
            </View>
            <MoneyText
              amountMinor={primaryTotal.you_owe_minor}
              currency={primaryTotal.currency}
              style={{ color: '#FFFFFF', marginTop: 3 }}
            />
          </View>
        </View>
      </Card>

      {/* Pending confirmations alert */}
      {(summary?.pending_confirmations ?? 0) > 0 ? (
        <Pressable onPress={() => router.push('/(tabs)/activity')} style={{ marginTop: 14 }}>
          <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 14 }}>
                {summary?.pending_confirmations} payment{(summary?.pending_confirmations ?? 0) > 1 ? 's' : ''} awaiting confirmation
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                Tap to review and confirm received settlements.
              </Text>
            </View>
            <Badge label="Review" tone="warning" />
          </Card>
        </Pressable>
      ) : null}

      {/* Quick Actions */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 14 }}>
        <Button
          title="New Group"
          leftIcon={<Plus size={18} color="#FFFFFF" />}
          onPress={() => router.push('/groups/create')}
          style={{ flex: 1 }}
        />
        <Button
          title="All Groups"
          variant="secondary"
          leftIcon={<Users size={18} color={colors.primaryText} />}
          onPress={() => router.push('/(tabs)/groups')}
          style={{ flex: 1 }}
        />
      </View>

      {/* Groups Summary */}
      <SectionHeader
        title="Your Groups"
        actionLabel="See all"
        onAction={() => router.push('/(tabs)/groups')}
      />

      {isLoading ? (
        <Card variant="muted" style={{ height: 84, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: colors.textMuted }}>Loading balances…</Text>
        </Card>
      ) : (summary?.groups?.length ?? 0) === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={26} color={colors.primary} />}
            title="No groups yet"
            description="Create a group for a trip, apartment, or dinner crew to start splitting bills."
            actionTitle="Create your first group"
            onAction={() => router.push('/groups/create')}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {summary!.groups.slice(0, 5).map((g) => (
            <Pressable
              key={g.group_id}
              onPress={() => router.push({ pathname: '/groups/[groupId]', params: { groupId: g.group_id } })}
            >
              <Card style={styles.groupRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{g.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, textTransform: 'capitalize', marginTop: 2 }}>
                    {g.type} · {g.currency}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <MoneyText amountMinor={g.net_balance_minor} currency={g.currency} colored showSign />
                  <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                    {g.net_balance_minor > 0 ? 'owes you' : g.net_balance_minor < 0 ? 'you owe' : 'settled'}
                  </Text>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  heroSplit: {
    flexDirection: 'row',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.28)',
  },
  heroMetric: {
    flex: 1,
  },
  heroDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginHorizontal: 14,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
