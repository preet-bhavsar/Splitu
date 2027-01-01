import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type { NotificationRow } from '@/types/database.types';

export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications(),
    enabled: Boolean(db && auth?.currentUser),
    queryFn: async (): Promise<NotificationRow[]> => {
      if (!db || !auth?.currentUser) return [];
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          where('userId', '==', auth.currentUser.uid),
          orderBy('createdAt', 'desc'),
        ),
      );
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          user_id: String(data.userId),
          group_id: (data.groupId as string | null) ?? null,
          type: (data.type as NotificationRow['type']) ?? 'expense_added',
          title: String(data.title ?? 'Alert'),
          body: String(data.body ?? ''),
          data: { expense_id: data.entityId },
          read_at: (data.readAt as string | null) ?? null,
          created_at: String(data.createdAt ?? ''),
        };
      });
    },
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId?: string) => {
      if (!db || !auth?.currentUser) return;
      const nowIso = new Date().toISOString();
      if (notificationId) {
        await updateDoc(doc(db, 'notifications', notificationId), { readAt: nowIso });
        return;
      }
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          where('userId', '==', auth.currentUser.uid),
          where('readAt', '==', null),
        ),
      );
      await Promise.all(snap.docs.map((d) => updateDoc(d.ref, { readAt: nowIso })));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.notifications() });
    },
  });
}
