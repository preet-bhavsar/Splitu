import React from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, CheckCheck } from '@/components/ui/icons';
import { Card, EmptyState, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';
import { useMarkNotificationsRead, useNotifications } from '@/features/notifications/api';

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { data: notifications, isRefetching, refetch } = useNotifications();
  const markRead = useMarkNotificationsRead();

  const hasUnread = (notifications ?? []).some((n) => !n.read_at);

  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 10 }}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <ArrowLeft size={24} color={colors.text} />
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Notifications</Text>
        <Pressable onPress={() => hasUnread && markRead.mutate(undefined)} hitSlop={10}>
          <CheckCheck size={22} color={hasUnread ? colors.primary : colors.iconMuted} />
        </Pressable>
      </View>

      <FlatList
        data={notifications ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24, paddingTop: 6 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon={<Bell size={26} color={colors.primary} />}
              title="All caught up"
              description="Expense updates, settlement requests, and reminders will appear here."
            />
          </Card>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              if (!item.read_at) markRead.mutate(item.id);
              const expenseId = item.data?.expense_id as string | undefined;
              if (item.group_id && expenseId) {
                router.push({
                  pathname: '/groups/[groupId]/expenses/[expenseId]',
                  params: { groupId: item.group_id, expenseId },
                });
              } else if (item.group_id) {
                router.push({ pathname: '/groups/[groupId]', params: { groupId: item.group_id } });
              }
            }}
          >
            <Card
              style={{
                backgroundColor: item.read_at ? colors.surface : colors.primarySoft,
                borderColor: item.read_at ? colors.border : colors.primary,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{item.title}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 3 }}>{item.body}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 6 }}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
            </Card>
          </Pressable>
        )}
      />
    </ScreenContainer>
  );
}
