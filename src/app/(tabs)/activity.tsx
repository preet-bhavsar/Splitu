import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Activity as ActivityIcon, ArrowRightLeft, Receipt, Users } from '@/components/ui/icons';
import { Card, Chip, EmptyState, MoneyText, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useActivityFeed } from '@/features/activity/api';
import type { ActivityLogRow } from '@/types/database.types';

function describeActivity(item: ActivityLogRow): string {
  const actor = String(item.metadata?.actor_name ?? item.metadata?.display_name ?? 'Someone');
  const title = item.metadata?.title ? `"${item.metadata.title}"` : '';
  if (item.entity_type === 'expense') return `${actor} ${item.action} expense ${title}`.trim();
  if (item.entity_type === 'settlement') return `${actor} ${item.action} a settlement`;
  if (item.entity_type === 'member') return `${actor} ${item.action} the group`;
  return `${actor} ${item.action} the group`;
}

export default function ActivityScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<'all' | 'expense' | 'settlement' | 'member'>('all');
  const { data, isRefetching, refetch, fetchNextPage, hasNextPage } = useActivityFeed();

  const items = useMemo(() => {
    const flat = data?.pages.flat() ?? [];
    if (filter === 'all') return flat;
    return flat.filter((i) => i.entity_type === filter);
  }, [data, filter]);

  return (
    <ScreenContainer>
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 6 }}>
        Activity
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginVertical: 12 }}>
        {(['all', 'expense', 'settlement', 'member'] as const).map((f) => (
          <Chip
            key={f}
            label={f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1) + 's'}
            selected={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
        onEndReached={() => {
          if (hasNextPage) void fetchNextPage();
        }}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon={<ActivityIcon size={26} color={colors.primary} />}
              title="No activity yet"
              description="Expenses, settlements, and member joins will show up here in real time."
            />
          </Card>
        }
        renderItem={({ item }) => {
          const amountMinor = Number(item.metadata?.total_amount_minor ?? item.metadata?.amount_minor ?? 0);
          const currency = String(item.metadata?.currency ?? 'INR');
          const Icon =
            item.entity_type === 'expense'
              ? Receipt
              : item.entity_type === 'settlement'
                ? ArrowRightLeft
                : Users;

          return (
            <Pressable
              onPress={() => {
                if (item.entity_type === 'expense' && item.action !== 'deleted') {
                  router.push({
                    pathname: '/groups/[groupId]/expenses/[expenseId]',
                    params: { groupId: item.group_id, expenseId: item.entity_id },
                  });
                } else {
                  router.push({ pathname: '/groups/[groupId]', params: { groupId: item.group_id } });
                }
              }}
            >
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: colors.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                    {describeActivity(item)}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    {item.group?.name ?? 'Group'} · {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>
                {amountMinor > 0 ? <MoneyText amountMinor={amountMinor} currency={currency} size="sm" /> : null}
              </Card>
            </Pressable>
          );
        }}
      />
    </ScreenContainer>
  );
}
