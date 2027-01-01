import React, { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Home, Plane, Plus, Users, Heart, Calendar } from '@/components/ui/icons';
import { Card, Chip, EmptyState, MoneyText, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useDashboardSummary, useGroups } from '@/features/groups/api';
import type { GroupType } from '@/types/database.types';

function groupIcon(type: GroupType, color: string) {
  switch (type) {
    case 'trip':
      return <Plane size={20} color={color} />;
    case 'home':
      return <Home size={20} color={color} />;
    case 'couple':
      return <Heart size={20} color={color} />;
    case 'event':
      return <Calendar size={20} color={color} />;
    default:
      return <Users size={20} color={color} />;
  }
}

export default function GroupsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [showArchived, setShowArchived] = useState(false);
  const { data: groups, isRefetching, refetch } = useGroups(showArchived);
  const { data: summary } = useDashboardSummary();

  const netByGroup = new Map(
    (summary?.groups ?? []).map((g) => [g.group_id, g.net_balance_minor]),
  );

  return (
    <ScreenContainer
      scroll
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
    >
      <View style={styles.header}>
        <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>Groups</Text>
        <Pressable
          onPress={() => router.push('/groups/create')}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Plus size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 16 }}>
        <Chip label="Active" selected={!showArchived} onPress={() => setShowArchived(false)} />
        <Chip label="Include Archived" selected={showArchived} onPress={() => setShowArchived(true)} />
      </View>

      {(groups ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={28} color={colors.primary} />}
            title="No groups found"
            description="Create a shared group and invite friends with a link or code."
            actionTitle="Create Group"
            onAction={() => router.push('/groups/create')}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {(groups ?? []).map((group) => {
            const net = netByGroup.get(group.id) ?? 0;
            return (
              <Pressable
                key={group.id}
                onPress={() => router.push({ pathname: '/groups/[groupId]', params: { groupId: group.id } })}
              >
                <Card style={styles.row}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                    {groupIcon(group.type, colors.primary)}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                      {group.name}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2, textTransform: 'capitalize' }}>
                      {group.type} · {group.currency}
                      {group.archived_at ? ' · Archived' : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', marginRight: 6 }}>
                    <MoneyText amountMinor={net} currency={group.currency} colored showSign size="sm" />
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                      {net > 0 ? 'you get' : net < 0 ? 'you owe' : 'settled'}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.iconMuted} />
                </Card>
              </Pressable>
            );
          })}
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
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
