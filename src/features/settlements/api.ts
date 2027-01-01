import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type { SettlementMethod, SettlementRow } from '@/types/database.types';

export function useGroupSettlements(groupId: string) {
  return useQuery({
    queryKey: queryKeys.groupSettlements(groupId),
    enabled: Boolean(groupId && db),
    queryFn: async (): Promise<SettlementRow[]> => {
      if (!db) return [];
      const snap = await getDocs(collection(db, 'groups', groupId, 'settlements'));
      return snap.docs
        .map((sd) => {
          const d = sd.data();
          return {
            id: sd.id,
            group_id: groupId,
            from_user_id: String(d.fromUserId),
            to_user_id: String(d.toUserId),
            amount_minor: Number(d.amountMinor),
            currency: String(d.currency ?? 'INR'),
            method: (d.method as SettlementMethod) ?? 'upi',
            status: (d.status as SettlementRow['status']) ?? 'pending',
            upi_ref_tr: (d.upiRefTr as string | null) ?? null,
            upi_utr: (d.upiUtr as string | null) ?? null,
            note: (d.note as string | null) ?? null,
            created_by: String(d.createdBy ?? ''),
            confirmed_by: (d.confirmedBy as string | null) ?? null,
            paid_at: String(d.paidAt ?? ''),
            confirmed_at: (d.confirmedAt as string | null) ?? null,
            deleted_at: null,
            created_at: String(d.createdAt ?? ''),
            updated_at: String(d.createdAt ?? ''),
          };
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
  });
}

export function useRecordSettlement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      groupId: string;
      fromUserId: string;
      toUserId: string;
      amountMinor: number;
      method: SettlementMethod;
      upiRefTr?: string | null;
      upiUtr?: string | null;
      note?: string | null;
    }): Promise<string> => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable<Record<string, unknown>, { id: string }>(
        functions,
        'recordSettlementAtomic',
      );
      const res = await fn({
        groupId: input.groupId,
        fromUserId: input.fromUserId,
        toUserId: input.toUserId,
        amountMinor: input.amountMinor,
        method: input.method,
        upiRefTr: input.upiRefTr ?? undefined,
        upiUtr: input.upiUtr ?? undefined,
        note: input.note ?? undefined,
      });
      return res.data.id;
    },
    onSuccess: (_id, vars) => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupSettlements(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activity(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    },
  });
}

export function useRespondSettlement(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      settlementId: string;
      action: 'confirm' | 'reject' | 'cancel';
      upiUtr?: string | null;
    }) => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable(functions, 'respondSettlementAtomic');
      await fn({ groupId, settlementId: input.settlementId, action: input.action });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupSettlements(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activity(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    },
  });
}

export function useSendPaymentReminder() {
  return useMutation({
    mutationFn: async (input: { groupId: string; toUserId: string; amountMinor: number }) => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable(functions, 'sendPaymentReminder');
      const res = await fn(input);
      return res.data;
    },
  });
}
