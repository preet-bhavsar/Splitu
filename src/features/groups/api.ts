import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type {
  DashboardSummary,
  GroupBalanceRow,
  GroupMemberRow,
  GroupRow,
  GroupType,
} from '@/types/database.types';

const TYPE_TO_CATEGORY: Record<GroupType, string> = {
  trip: 'Travel',
  home: 'Home',
  couple: 'Friends',
  event: 'Friends',
  other: 'Other',
};

const CATEGORY_TO_TYPE: Record<string, GroupType> = {
  Travel: 'trip',
  Home: 'home',
  Friends: 'other',
  Office: 'other',
  Family: 'home',
  Other: 'other',
};

function mapGroup(id: string, d: Record<string, unknown>): GroupRow {
  return {
    id,
    name: String(d.name ?? 'Group'),
    description: (d.description as string | null) ?? null,
    type: CATEGORY_TO_TYPE[String(d.category ?? 'Other')] ?? (d.type as GroupType) ?? 'other',
    currency: String(d.currency ?? 'INR'),
    simplify_debts: Boolean(d.simplifyDebts ?? true),
    cover_path: null,
    created_by: String(d.createdBy ?? ''),
    archived_at: (d.archivedAt as string | null) ?? null,
    created_at: String(d.createdAt ?? ''),
    updated_at: String(d.updatedAt ?? ''),
  };
}

async function computeGroupBalancesData(groupId: string): Promise<GroupBalanceRow[]> {
  if (!db) return [];
  const [groupSnap, expSnap, stSnap] = await Promise.all([
    getDoc(doc(db, 'groups', groupId)),
    getDocs(collection(db, 'groups', groupId, 'expenses')),
    getDocs(collection(db, 'groups', groupId, 'settlements')),
  ]);
  if (!groupSnap.exists()) return [];

  const members = (groupSnap.data().members as Array<Record<string, unknown>>) ?? [];
  const rows = new Map<string, GroupBalanceRow>();
  for (const m of members) {
    const uid = String(m.userId);
    rows.set(uid, {
      user_id: uid,
      display_name: String(m.name ?? 'Member'),
      avatar_path: (m.avatarPath as string | null) ?? null,
      upi_id: (m.upiId as string | null) ?? null,
      total_paid_minor: 0,
      total_owed_minor: 0,
      settlements_sent_minor: 0,
      settlements_received_minor: 0,
      net_balance_minor: 0,
      pending_outgoing_minor: 0,
      pending_incoming_minor: 0,
    });
  }

  for (const ed of expSnap.docs) {
    const e = ed.data();
    if (e.deletedAt) continue;
    for (const p of (e.payers as Array<{ userId: string; paidAmountMinor: number }>) ?? []) {
      const r = rows.get(p.userId);
      if (r) r.total_paid_minor += Number(p.paidAmountMinor);
    }
    for (const s of (e.splits as Array<{ userId: string; owedAmountMinor: number }>) ?? []) {
      const r = rows.get(s.userId);
      if (r) r.total_owed_minor += Number(s.owedAmountMinor);
    }
  }

  for (const sd of stSnap.docs) {
    const s = sd.data();
    const amt = Number(s.amountMinor);
    const from = rows.get(String(s.fromUserId));
    const to = rows.get(String(s.toUserId));
    if (s.status === 'confirmed') {
      if (from) from.settlements_sent_minor += amt;
      if (to) to.settlements_received_minor += amt;
    } else if (s.status === 'pending') {
      if (from) from.pending_outgoing_minor += amt;
      if (to) to.pending_incoming_minor += amt;
    }
  }

  return [...rows.values()].map((r) => ({
    ...r,
    net_balance_minor:
      r.total_paid_minor - r.total_owed_minor + r.settlements_sent_minor - r.settlements_received_minor,
  }));
}

export function useDashboardSummary(enabled = true) {
  return useQuery({
    queryKey: queryKeys.dashboard(),
    enabled: enabled && Boolean(db && auth?.currentUser),
    queryFn: async (): Promise<DashboardSummary> => {
      if (!db || !auth?.currentUser) {
        return { currency_totals: [], groups: [], pending_confirmations: 0 };
      }
      const uid = auth.currentUser.uid;
      const gSnap = await getDocs(
        query(collection(db, 'groups'), where('memberIds', 'array-contains', uid)),
      );

      let owedToYou = 0;
      let youOwe = 0;
      let pendingConfirmations = 0;
      const groupSummaries: DashboardSummary['groups'] = [];

      for (const gd of gSnap.docs) {
        const g = mapGroup(gd.id, gd.data() as Record<string, unknown>);
        if (g.archived_at) continue;
        const balances = await computeGroupBalancesData(gd.id);
        const me = balances.find((b) => b.user_id === uid);
        const net = me?.net_balance_minor ?? 0;
        if (net > 0) owedToYou += net;
        if (net < 0) youOwe += Math.abs(net);
        pendingConfirmations += (me?.pending_incoming_minor ?? 0) > 0 ? 1 : 0;
        groupSummaries.push({
          group_id: g.id,
          name: g.name,
          type: g.type,
          currency: g.currency,
          net_balance_minor: net,
        });
      }

      return {
        currency_totals: [
          {
            currency: 'INR',
            owed_to_you_minor: owedToYou,
            you_owe_minor: youOwe,
            net_minor: owedToYou - youOwe,
          },
        ],
        groups: groupSummaries.sort((a, b) => Math.abs(b.net_balance_minor) - Math.abs(a.net_balance_minor)),
        pending_confirmations: pendingConfirmations,
      };
    },
  });
}

export function useGroups(includeArchived = false) {
  return useQuery({
    queryKey: queryKeys.groups(includeArchived),
    enabled: Boolean(db && auth?.currentUser),
    queryFn: async (): Promise<GroupRow[]> => {
      if (!db || !auth?.currentUser) return [];
      const snap = await getDocs(
        query(collection(db, 'groups'), where('memberIds', 'array-contains', auth.currentUser.uid)),
      );
      return snap.docs
        .map((d) => mapGroup(d.id, d.data() as Record<string, unknown>))
        .filter((g) => includeArchived || !g.archived_at)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
  });
}

export function useGroup(groupId: string) {
  return useQuery({
    queryKey: queryKeys.group(groupId),
    enabled: Boolean(groupId && db),
    queryFn: async (): Promise<GroupRow> => {
      if (!db) throw new Error('Firebase not configured');
      const snap = await getDoc(doc(db, 'groups', groupId));
      if (!snap.exists()) throw new Error('Group not found');
      return mapGroup(snap.id, snap.data() as Record<string, unknown>);
    },
  });
}

export function useGroupMembers(groupId: string) {
  return useQuery({
    queryKey: queryKeys.groupMembers(groupId),
    enabled: Boolean(groupId && db),
    queryFn: async (): Promise<GroupMemberRow[]> => {
      if (!db) return [];
      const snap = await getDoc(doc(db, 'groups', groupId));
      if (!snap.exists()) return [];
      const members = (snap.data().members as Array<Record<string, unknown>>) ?? [];
      return members
        .filter((m) => !m.removedAt)
        .map((m) => ({
          group_id: groupId,
          user_id: String(m.userId),
          role: (m.role as GroupMemberRow['role']) ?? 'member',
          member_display_name: String(m.name ?? 'Member'),
          is_muted: false,
          joined_at: String(m.joinedAt ?? ''),
          left_at: null,
          profile: {
            id: String(m.userId),
            display_name: String(m.name ?? 'Member'),
            avatar_path: (m.avatarPath as string | null) ?? null,
            upi_id: (m.upiId as string | null) ?? null,
            email: (m.email as string | null) ?? null,
          },
        }));
    },
  });
}

export function useGroupBalances(groupId: string) {
  return useQuery({
    queryKey: queryKeys.groupBalances(groupId),
    enabled: Boolean(groupId && db),
    queryFn: () => computeGroupBalancesData(groupId),
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      type: GroupType;
      currency: string;
      description?: string;
      simplifyDebts: boolean;
    }): Promise<GroupRow> => {
      if (!db || !auth?.currentUser) throw new Error('Firebase not configured');
      const u = auth.currentUser;
      const nowIso = new Date().toISOString();
      const refDoc = doc(collection(db, 'groups'));
      const data = {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        category: TYPE_TO_CATEGORY[input.type] ?? 'Other',
        type: input.type,
        currency: input.currency.toUpperCase(),
        simplifyDebts: input.simplifyDebts,
        createdBy: u.uid,
        memberIds: [u.uid],
        memberRoles: { [u.uid]: 'owner' },
        members: [
          {
            userId: u.uid,
            name: u.displayName || u.email?.split('@')[0] || 'Owner',
            email: u.email || '',
            avatarColor: '#059669',
            role: 'owner',
            joinedAt: nowIso,
            removedAt: null,
          },
        ],
        archivedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await setDoc(refDoc, data);
      return mapGroup(refDoc.id, data);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['groups'] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    },
  });
}

export function useToggleSimplifyDebts(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (simplifyDebts: boolean) => {
      if (!db) throw new Error('Firebase not configured');
      await updateDoc(doc(db, 'groups', groupId), { simplifyDebts, updatedAt: new Date().toISOString() });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.group(groupId) });
    },
  });
}

export function useCreateGroupInvite(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input?: { ttlHours?: number; maxUses?: number }) => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable<
        { groupId: string; ttlHours: number; maxUses: number },
        { id: string; token: string; expiresAt: string; maxUses: number }
      >(functions, 'createGroupInvitation');
      const res = await fn({
        groupId,
        ttlHours: input?.ttlHours ?? 168,
        maxUses: input?.maxUses ?? 25,
      });
      return {
        id: res.data.id,
        code: res.data.token,
        expires_at: res.data.expiresAt,
        max_uses: res.data.maxUses,
      };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupInvites(groupId) });
    },
  });
}

export function useAcceptGroupInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rawCode: string): Promise<string> => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable<{ token: string }, { ok: boolean; group_id?: string; message?: string }>(
        functions,
        'acceptGroupInvitation',
      );
      const res = await fn({ token: rawCode });
      if (!res.data.ok || !res.data.group_id) {
        throw new Error(res.data.message ?? 'Could not accept invitation');
      }
      return res.data.group_id;
    },
    onSuccess: (groupId) => {
      void qc.invalidateQueries({ queryKey: ['groups'] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
      void qc.invalidateQueries({ queryKey: queryKeys.group(groupId) });
    },
  });
}

export function useArchiveGroup(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!db) throw new Error('Firebase not configured');
      await updateDoc(doc(db, 'groups', groupId), { archivedAt: new Date().toISOString() });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['groups'] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
    },
  });
}
