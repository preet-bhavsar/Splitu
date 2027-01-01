import { useInfiniteQuery } from '@tanstack/react-query';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type { ActivityLogRow } from '@/types/database.types';

export function useActivityFeed(groupId?: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.activity(groupId),
    initialPageParam: 0,
    enabled: Boolean(db && auth?.currentUser),
    queryFn: async (): Promise<ActivityLogRow[]> => {
      if (!db || !auth?.currentUser) return [];

      const groupIds: Array<{ id: string; name: string }> = [];
      if (groupId) {
        groupIds.push({ id: groupId, name: 'Group' });
      } else {
        const gSnap = await getDocs(
          query(collection(db, 'groups'), where('memberIds', 'array-contains', auth.currentUser.uid)),
        );
        for (const g of gSnap.docs) {
          groupIds.push({ id: g.id, name: String(g.data().name ?? 'Group') });
        }
      }

      const all: ActivityLogRow[] = [];
      for (const g of groupIds) {
        const snap = await getDocs(
          query(collection(db, 'groups', g.id, 'activityLogs'), orderBy('createdAt', 'desc')),
        );
        for (const d of snap.docs) {
          const data = d.data();
          all.push({
            id: d.id,
            group_id: g.id,
            actor_id: String(data.actorId ?? ''),
            entity_type: (data.entityType as ActivityLogRow['entity_type']) ?? 'group',
            entity_id: String(data.entityId ?? ''),
            action: String(data.action ?? 'created'),
            metadata: {
              title: data.summary,
              total_amount_minor: data.amountMinor,
              currency: 'INR',
            },
            created_at: String(data.createdAt ?? ''),
            group: { id: g.id, name: g.name },
          });
        }
      }
      return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    getNextPageParam: () => undefined,
  });
}
