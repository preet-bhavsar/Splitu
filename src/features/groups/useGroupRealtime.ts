import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';

/**
 * Subscribes to Firestore real-time listeners for a group's expenses, settlements,
 * and activityLogs, invalidating TanStack Query caches automatically.
 */
export function useGroupRealtime(groupId: string) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!groupId || !db) return;

    const u1 = onSnapshot(collection(db, 'groups', groupId, 'expenses'), () => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupExpenses(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    });

    const u2 = onSnapshot(collection(db, 'groups', groupId, 'settlements'), () => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupSettlements(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    });

    const u3 = onSnapshot(collection(db, 'groups', groupId, 'activityLogs'), () => {
      void qc.invalidateQueries({ queryKey: queryKeys.activity(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activity() });
    });

    return () => {
      u1();
      u2();
      u3();
    };
  }, [groupId, qc]);
}
