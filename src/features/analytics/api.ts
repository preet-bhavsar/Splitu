import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type { SpendingAnalytics } from '@/types/database.types';

export type AnalyticsRange = '1m' | '3m' | '6m' | '1y';

function rangeToStart(range: AnalyticsRange): string {
  const start = new Date();
  if (range === '1m') start.setMonth(start.getMonth() - 1);
  else if (range === '3m') start.setMonth(start.getMonth() - 3);
  else if (range === '6m') start.setMonth(start.getMonth() - 6);
  else start.setFullYear(start.getFullYear() - 1);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

export function useSpendingAnalytics(range: AnalyticsRange, groupId?: string) {
  return useQuery({
    queryKey: queryKeys.analytics(range, groupId),
    enabled: Boolean(db && auth?.currentUser),
    queryFn: async (): Promise<SpendingAnalytics> => {
      if (!db || !auth?.currentUser) {
        return {
          total_share_minor: 0,
          total_paid_minor: 0,
          expense_count: 0,
          by_category: [],
          by_month: [],
          by_group: [],
        };
      }
      const uid = auth.currentUser.uid;
      const startDate = rangeToStart(range);
      const gSnap = await getDocs(
        query(collection(db, 'groups'), where('memberIds', 'array-contains', uid)),
      );

      let totalShare = 0;
      let totalPaid = 0;
      let count = 0;
      const catMap = new Map<string, { share: number; paid: number }>();
      const monthMap = new Map<string, { share: number; paid: number }>();
      const groupList: SpendingAnalytics['by_group'] = [];

      for (const gd of gSnap.docs) {
        if (groupId && gd.id !== groupId) continue;
        const expSnap = await getDocs(collection(db, 'groups', gd.id, 'expenses'));
        let gShare = 0;
        let gPaid = 0;
        for (const ed of expSnap.docs) {
          const e = ed.data();
          if (e.deletedAt || String(e.expenseDate ?? '') < startDate) continue;
          count++;
          const myShare =
            ((e.splits as Array<{ userId: string; owedAmountMinor: number }>) ?? []).find(
              (s) => s.userId === uid,
            )?.owedAmountMinor ?? 0;
          const myPaid =
            ((e.payers as Array<{ userId: string; paidAmountMinor: number }>) ?? []).find(
              (p) => p.userId === uid,
            )?.paidAmountMinor ?? 0;
          totalShare += Number(myShare);
          totalPaid += Number(myPaid);
          gShare += Number(myShare);
          gPaid += Number(myPaid);

          const cat = String(e.category ?? 'Other');
          const c = catMap.get(cat) ?? { share: 0, paid: 0 };
          c.share += Number(myShare);
          c.paid += Number(myPaid);
          catMap.set(cat, c);

          const mk = String(e.expenseDate ?? '').slice(0, 7);
          const m = monthMap.get(mk) ?? { share: 0, paid: 0 };
          m.share += Number(myShare);
          m.paid += Number(myPaid);
          monthMap.set(mk, m);
        }
        if (gShare > 0 || gPaid > 0) {
          groupList.push({
            group_id: gd.id,
            group_name: String(gd.data().name ?? 'Group'),
            share_minor: gShare,
            paid_minor: gPaid,
          });
        }
      }

      return {
        total_share_minor: totalShare,
        total_paid_minor: totalPaid,
        expense_count: count,
        by_category: [...catMap.entries()]
          .map(([category_name, v]) => ({
            category_name,
            icon: 'receipt',
            color_token: 'emerald',
            share_minor: v.share,
            paid_minor: v.paid,
          }))
          .sort((a, b) => b.share_minor - a.share_minor),
        by_month: [...monthMap.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month_key, v]) => ({ month_key, share_minor: v.share, paid_minor: v.paid })),
        by_group: groupList.sort((a, b) => b.share_minor - a.share_minor),
      };
    },
  });
}
