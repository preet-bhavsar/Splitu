import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  ActivityLog,
  Expense,
  ExpenseCategory,
  ExpensePayer,
  ExpenseReceipt,
  ExpenseSplit,
  Group,
  GroupCategory,
  GroupInvitation,
  NotificationItem,
  NotificationSettings,
  Settlement,
  SettlementMethod,
  SplitType,
  UserProfile,
} from '@/types/models';
import { formatINR } from '@/core/money';
import { isFirebaseConfigured } from '@/lib/firebase';
import {
  createGroupCloud,
  deleteExpenseCloud,
  markAllNotificationsReadCloud,
  markNotificationReadCloud,
  recordSettlementCloud,
  removeGroupMemberCloud,
  respondSettlementCloud,
  saveExpenseCloud,
  sendPaymentReminderCloud,
  updateGroupCloud,
  updateUserProfileCloud,
} from '@/services/firestoreService';
import { createId, createInviteCode } from '@/lib/utils';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

interface AppState {
  isAuthenticated: boolean;
  authMode: 'firebase';
  currentUserId: string;
  users: UserProfile[];
  groups: Group[];
  invitations: GroupInvitation[];
  expenses: Expense[];
  settlements: Settlement[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
  notificationSettings: NotificationSettings;
  toasts: ToastMessage[];

  // Toast helpers
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Session actions (Firebase Auth only — no demo/mock auth)
  clearSessionState: () => void;
  logout: () => void;

  // Profile & Settings
  updateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'phone' | 'upiId'>>) => void;
  updateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  clearWorkspace: () => void;

  // Groups
  createGroup: (input: {
    name: string;
    description?: string;
    category: GroupCategory;
    simplifyDebts: boolean;
    memberNames?: string[];
  }) => Group;
  updateGroup: (groupId: string, patch: Partial<Pick<Group, 'name' | 'description' | 'category' | 'simplifyDebts'>>) => void;
  addMemberByName: (groupId: string, name: string, email?: string, upiId?: string) => UserProfile;
  removeMemberFromGroup: (groupId: string, userId: string) => void;
  createInvitation: (groupId: string, ttlHours?: number, maxUses?: number) => GroupInvitation;
  revokeInvitation: (inviteId: string) => void;
  acceptInvitation: (code: string) => { ok: true; groupId: string } | { ok: false; error: string };

  // Expenses
  addExpense: (input: {
    groupId: string;
    title: string;
    totalAmountMinor: number;
    category: ExpenseCategory;
    splitType: SplitType;
    payers: ExpensePayer[];
    splits: ExpenseSplit[];
    expenseDate: string;
    notes?: string;
    receipt?: Omit<ExpenseReceipt, 'id' | 'expenseId' | 'uploadedBy' | 'createdAt'> | null;
  }) => Expense;
  updateExpense: (
    expenseId: string,
    input: {
      groupId: string;
      title: string;
      totalAmountMinor: number;
      category: ExpenseCategory;
      splitType: SplitType;
      payers: ExpensePayer[];
      splits: ExpenseSplit[];
      expenseDate: string;
      notes?: string;
      receipt?: Omit<ExpenseReceipt, 'id' | 'expenseId' | 'uploadedBy' | 'createdAt'> | null;
    },
  ) => void;
  deleteExpense: (expenseId: string) => void;

  // Settlements
  recordSettlement: (input: {
    groupId: string;
    fromUserId: string;
    toUserId: string;
    amountMinor: number;
    method: SettlementMethod;
    note?: string;
    upiRefTr?: string;
    upiUtr?: string;
  }) => Settlement;
  confirmSettlement: (settlementId: string, utr?: string) => void;
  cancelSettlement: (settlementId: string) => void;
  rejectSettlement: (settlementId: string) => void;
  sendPaymentReminder: (groupId: string, toUserId: string, amountMinor: number) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const EMPTY_DATA = {
  users: [] as UserProfile[],
  groups: [] as Group[],
  invitations: [] as GroupInvitation[],
  expenses: [] as Expense[],
  settlements: [] as Settlement[],
  activityLogs: [] as ActivityLog[],
  notifications: [] as NotificationItem[],
};
const AVATAR_COLORS = ['#059669', '#0284C7', '#7C3AED', '#E11D48', '#D97706', '#0D9488'];

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      authMode: 'firebase',
      currentUserId: '',
      ...EMPTY_DATA,
      notificationSettings: {
        expenseAdded: true,
        expenseUpdated: true,
        paymentRequests: true,
        settlementUpdates: true,
        groupActivity: true,
      },
      toasts: [],

      pushToast: (message, tone = 'success') => {
        const id = createId('toast');
        set((s) => ({ toasts: [...s.toasts, { id, tone, message }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 3800);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      clearSessionState: () =>
        set({
          isAuthenticated: false,
          authMode: 'firebase',
          currentUserId: '',
          ...EMPTY_DATA,
        }),

      logout: () => get().clearSessionState(),

      updateProfile: (patch) => {
        const uid = get().currentUserId;
        if (!uid) return;
        set((s) => ({
          users: s.users.map((u) => (u.id === uid ? { ...u, ...patch } : u)),
        }));
        if (isFirebaseConfigured) {
          void updateUserProfileCloud(uid, patch).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Profile sync failed', 'error'),
          );
        }
        get().pushToast('Profile updated');
      },

      updateNotificationSettings: (patch) => {
        set((s) => ({ notificationSettings: { ...s.notificationSettings, ...patch } }));
        get().pushToast('Notification preferences saved');
      },

      clearWorkspace: () => {
        const current = get().users.find((u) => u.id === get().currentUserId);
        set({
          ...EMPTY_DATA,
          users: current ? [current] : [],
        });
        get().pushToast('Local view cleared');
      },

      createGroup: ({ name, description, category, simplifyDebts, memberNames = [] }) => {
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const extraUsers: UserProfile[] = [];
        const extraMembers: Group['members'] = [];

        for (const raw of memberNames) {
          const clean = raw.trim();
          if (!clean) continue;
          const existing = get().users.find((u) => u.name.toLowerCase() === clean.toLowerCase());
          if (existing) {
            if (existing.id !== uid && !extraMembers.some((m) => m.userId === existing.id)) {
              extraMembers.push({ userId: existing.id, role: 'member', joinedAt: now });
            }
          } else {
            const nu: UserProfile = {
              id: createId('u'),
              name: clean,
              email: `${clean.toLowerCase().replace(/[^a-z0-9]/g, '.')}@splitu.app`,
              currency: 'INR',
              avatarColor: AVATAR_COLORS[(get().users.length + extraUsers.length) % AVATAR_COLORS.length],
              createdAt: now,
            };
            extraUsers.push(nu);
            extraMembers.push({ userId: nu.id, role: 'member', joinedAt: now });
          }
        }

        const group: Group = {
          id: createId('g'),
          name: name.trim(),
          description: description?.trim() || undefined,
          category,
          currency: 'INR',
          simplifyDebts,
          createdBy: uid,
          members: [{ userId: uid, role: 'owner', joinedAt: now }, ...extraMembers],
          createdAt: now,
          updatedAt: now,
        };

        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        const log: ActivityLog = {
          id: createId('act'),
          groupId: group.id,
          actorId: uid,
          entityType: 'group',
          entityId: group.id,
          action: 'created',
          summary: `${actor} created group "${group.name}"`,
          createdAt: now,
        };

        set((s) => ({
          users: [...s.users, ...extraUsers],
          groups: [group, ...s.groups],
          activityLogs: [log, ...s.activityLogs],
        }));
        if (isFirebaseConfigured) {
          const owner = get().users.find((u) => u.id === uid);
          if (owner) {
            void createGroupCloud({ id: group.id, name, description, category, simplifyDebts, owner }).catch((err) =>
              get().pushToast(err instanceof Error ? err.message : 'Failed to create group in Firestore', 'error'),
            );
          }
        }
        get().pushToast(`Group "${group.name}" created`);
        return group;
      },

      updateGroup: (groupId, patch) => {
        const now = new Date().toISOString();
        set((s) => ({
          groups: s.groups.map((g) => (g.id === groupId ? { ...g, ...patch, updatedAt: now } : g)),
        }));
        if (isFirebaseConfigured) {
          void updateGroupCloud(groupId, patch).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Failed to update group', 'error'),
          );
        }
        get().pushToast('Group updated');
      },

      addMemberByName: (groupId, name, email, upiId) => {
        const clean = name.trim();
        const now = new Date().toISOString();
        let memberUser = get().users.find((u) => u.name.toLowerCase() === clean.toLowerCase());
        const isNew = !memberUser;
        if (!memberUser) {
          memberUser = {
            id: createId('u'),
            name: clean,
            email: email?.trim() || `${clean.toLowerCase().replace(/[^a-z0-9]/g, '.')}@splitu.app`,
            upiId: upiId?.trim() || undefined,
            currency: 'INR',
            avatarColor: AVATAR_COLORS[get().users.length % AVATAR_COLORS.length],
            createdAt: now,
          };
        }
        const target = memberUser;
        set((s) => ({
          users: isNew ? [...s.users, target] : s.users,
          groups: s.groups.map((g) => {
            if (g.id !== groupId) return g;
            const existing = g.members.find((m) => m.userId === target.id);
            if (existing) {
              return {
                ...g,
                members: g.members.map((m) =>
                  m.userId === target.id ? { ...m, removedAt: null } : m,
                ),
                updatedAt: now,
              };
            }
            return {
              ...g,
              members: [...g.members, { userId: target.id, role: 'member', joinedAt: now }],
              updatedAt: now,
            };
          }),
          activityLogs: [
            {
              id: createId('act'),
              groupId,
              actorId: s.currentUserId,
              entityType: 'member',
              entityId: target.id,
              action: 'joined',
              summary: `${target.name} was added to the group`,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        get().pushToast(`${target.name} added to group`);
        return target;
      },

      removeMemberFromGroup: (groupId, userId) => {
        const now = new Date().toISOString();
        const userName = get().users.find((u) => u.id === userId)?.name ?? 'Member';
        // Soft remove so historical expenses & balances stay mathematically accurate
        set((s) => ({
          groups: s.groups.map((g) =>
            g.id === groupId
              ? {
                  ...g,
                  members: g.members.map((m) =>
                    m.userId === userId ? { ...m, removedAt: now } : m,
                  ),
                  updatedAt: now,
                }
              : g,
          ),
          activityLogs: [
            {
              id: createId('act'),
              groupId,
              actorId: s.currentUserId,
              entityType: 'member',
              entityId: userId,
              action: 'removed',
              summary: `${userName} was removed (historical records preserved)`,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void removeGroupMemberCloud(groupId, userId).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Could not remove member', 'error'),
          );
        }
        get().pushToast(`${userName} removed; history preserved`, 'info');
      },

      createInvitation: (groupId, ttlHours = 168, maxUses = 25) => {
        const now = new Date();
        const exp = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);
        const invite: GroupInvitation = {
          id: createId('inv'),
          groupId,
          code: createInviteCode(),
          createdBy: get().currentUserId,
          expiresAt: exp.toISOString(),
          maxUses,
          useCount: 0,
          status: 'active',
          revokedAt: null,
          createdAt: now.toISOString(),
        };
        set((s) => ({ invitations: [invite, ...s.invitations] }));
        get().pushToast('New invitation link generated!');
        return invite;
      },

      revokeInvitation: (inviteId) => {
        const now = new Date().toISOString();
        set((s) => ({
          invitations: s.invitations.map((i) =>
            i.id === inviteId ? { ...i, status: 'revoked', revokedAt: now } : i,
          ),
        }));
        get().pushToast('Invitation link revoked', 'info');
      },

      acceptInvitation: (code) => {
        const clean = code.trim();
        const inv = get().invitations.find(
          (i) => i.code === clean || i.code.toUpperCase() === clean.toUpperCase(),
        );
        if (!inv) return { ok: false, error: 'Invitation link not found.' };
        if (inv.status === 'revoked') return { ok: false, error: 'This invitation has been revoked.' };
        if (new Date(inv.expiresAt) < new Date()) return { ok: false, error: 'This invitation has expired.' };

        const uid = get().currentUserId;
        const group = get().groups.find((g) => g.id === inv.groupId);
        if (!group) return { ok: false, error: 'The group for this invitation no longer exists.' };
        const alreadyActive = group.members.some((m) => m.userId === uid && !m.removedAt);
        if (alreadyActive) {
          get().pushToast('You are already a member of this group', 'info');
          return { ok: true, groupId: inv.groupId };
        }

        if (inv.status === 'exhausted' || inv.useCount >= inv.maxUses) {
          return { ok: false, error: 'This invitation has reached its maximum usage limit.' };
        }

        const now = new Date().toISOString();
        set((s) => ({
          invitations: s.invitations.map((i) =>
            i.id === inv.id
              ? {
                  ...i,
                  useCount: i.useCount + 1,
                  status: i.useCount + 1 >= i.maxUses ? 'exhausted' : i.status,
                }
              : i,
          ),
          groups: s.groups.map((g) => {
            if (g.id !== inv.groupId) return g;
            const exists = g.members.some((m) => m.userId === uid && !m.removedAt);
            if (exists) return g;
            const removed = g.members.some((m) => m.userId === uid);
            return {
              ...g,
              members: removed
                ? g.members.map((m) => (m.userId === uid ? { ...m, removedAt: null } : m))
                : [...g.members, { userId: uid, role: 'member', joinedAt: now }],
            };
          }),
        }));
        get().pushToast('Joined group successfully!');
        return { ok: true, groupId: inv.groupId };
      },

      addExpense: (input) => {
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const id = createId('e');
        const expense: Expense = {
          id,
          groupId: input.groupId,
          title: input.title.trim(),
          totalAmountMinor: input.totalAmountMinor,
          currency: 'INR',
          category: input.category,
          splitType: input.splitType,
          payers: input.payers,
          splits: input.splits,
          expenseDate: input.expenseDate,
          notes: input.notes?.trim() || undefined,
          receipt: input.receipt
            ? {
                ...input.receipt,
                id: createId('rcpt'),
                expenseId: id,
                uploadedBy: uid,
                createdAt: now,
              }
            : null,
          createdBy: uid,
          updatedBy: uid,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };

        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        const groupName = get().groups.find((g) => g.id === input.groupId)?.name ?? 'Group';

        set((s) => ({
          expenses: [expense, ...s.expenses],
          groups: s.groups.map((g) => (g.id === input.groupId ? { ...g, updatedAt: now } : g)),
          activityLogs: [
            {
              id: createId('act'),
              groupId: input.groupId,
              actorId: uid,
              entityType: 'expense',
              entityId: id,
              action: 'created',
              summary: `${actor} added "${expense.title}" (${expense.splitType} split)`,
              amountMinor: expense.totalAmountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
          notifications: [
            {
              id: createId('n'),
              userId: uid,
              groupId: input.groupId,
              entityId: id,
              type: 'expense_added',
              title: `Expense added in ${groupName}`,
              body: `"${expense.title}" — ${formatINR(expense.totalAmountMinor)} split ${expense.splitType}.`,
              href: `/expenses/${id}`,
              createdAt: now,
            },
            ...s.notifications,
          ],
        }));

        if (isFirebaseConfigured) {
          void saveExpenseCloud({
            groupId: input.groupId,
            title: input.title,
            totalAmountMinor: input.totalAmountMinor,
            category: input.category,
            splitType: input.splitType,
            payers: input.payers,
            splits: input.splits,
            expenseDate: input.expenseDate,
            notes: input.notes,
            receipt: input.receipt,
          }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Expense sync failed', 'error'),
          );
        }

        get().pushToast(`Added "${expense.title}" (${formatINR(expense.totalAmountMinor)})`);
        return expense;
      },

      updateExpense: (expenseId, input) => {
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        set((s) => ({
          expenses: s.expenses.map((e) => {
            if (e.id !== expenseId) return e;
            return {
              ...e,
              ...input,
              title: input.title.trim(),
              notes: input.notes?.trim() || undefined,
              receipt:
                input.receipt === undefined
                  ? e.receipt
                  : input.receipt
                    ? {
                        ...input.receipt,
                        id: createId('rcpt'),
                        expenseId,
                        uploadedBy: uid,
                        createdAt: now,
                      }
                    : null,
              updatedBy: uid,
              version: e.version + 1,
              updatedAt: now,
            };
          }),
          activityLogs: [
            {
              id: createId('act'),
              groupId: input.groupId,
              actorId: uid,
              entityType: 'expense',
              entityId: expenseId,
              action: 'updated',
              summary: `${actor} updated "${input.title.trim()}"`,
              amountMinor: input.totalAmountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void saveExpenseCloud({
            expenseId,
            groupId: input.groupId,
            title: input.title,
            totalAmountMinor: input.totalAmountMinor,
            category: input.category,
            splitType: input.splitType,
            payers: input.payers,
            splits: input.splits,
            expenseDate: input.expenseDate,
            notes: input.notes,
            receipt: input.receipt,
          }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Expense update sync failed', 'error'),
          );
        }

        get().pushToast('Expense updated & balances recalculated');
      },

      deleteExpense: (expenseId) => {
        const exp = get().expenses.find((e) => e.id === expenseId);
        if (!exp) return;
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        set((s) => ({
          expenses: s.expenses.map((e) => (e.id === expenseId ? { ...e, deletedAt: now } : e)),
          activityLogs: [
            {
              id: createId('act'),
              groupId: exp.groupId,
              actorId: uid,
              entityType: 'expense',
              entityId: expenseId,
              action: 'deleted',
              summary: `${actor} deleted "${exp.title}"`,
              amountMinor: exp.totalAmountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void deleteExpenseCloud(exp.groupId, expenseId).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
          );
        }

        get().pushToast(`Deleted "${exp.title}"`, 'info');
      },

      recordSettlement: (input) => {
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        // If payee records receipt directly, confirm immediately; otherwise stay pending.
        const isConfirmedImmediately = uid === input.toUserId;
        const st: Settlement = {
          id: createId('st'),
          groupId: input.groupId,
          fromUserId: input.fromUserId,
          toUserId: input.toUserId,
          amountMinor: input.amountMinor,
          currency: 'INR',
          method: input.method,
          status: isConfirmedImmediately ? 'confirmed' : 'pending',
          upiRefTr: input.upiRefTr,
          upiUtr: input.upiUtr,
          note: input.note?.trim() || undefined,
          createdBy: uid,
          confirmedBy: isConfirmedImmediately ? uid : null,
          paidAt: now,
          confirmedAt: isConfirmedImmediately ? now : null,
          createdAt: now,
        };
        const fromName = get().users.find((u) => u.id === input.fromUserId)?.name ?? 'Member';
        const toName = get().users.find((u) => u.id === input.toUserId)?.name ?? 'Member';

        set((s) => ({
          settlements: [st, ...s.settlements],
          activityLogs: [
            {
              id: createId('act'),
              groupId: input.groupId,
              actorId: uid,
              entityType: 'settlement',
              entityId: st.id,
              action: isConfirmedImmediately ? 'confirmed' : 'created',
              summary: `${fromName} → ${toName} ${formatINR(st.amountMinor)} via ${st.method.toUpperCase()} (${st.status})`,
              amountMinor: st.amountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
          notifications: [
            {
              id: createId('n'),
              userId: uid,
              groupId: input.groupId,
              entityId: st.id,
              type: isConfirmedImmediately ? 'settlement_confirmed' : 'settlement_pending',
              title: isConfirmedImmediately ? 'Settlement confirmed' : 'Settlement awaiting confirmation',
              body: `${fromName} → ${toName}: ${formatINR(st.amountMinor)} (${st.method.toUpperCase()}).`,
              href: '/settle',
              createdAt: now,
            },
            ...s.notifications,
          ],
        }));
        if (isFirebaseConfigured) {
          void recordSettlementCloud({
            groupId: input.groupId,
            fromUserId: input.fromUserId,
            toUserId: input.toUserId,
            amountMinor: input.amountMinor,
            method: input.method,
            note: input.note,
            upiRefTr: input.upiRefTr,
            upiUtr: input.upiUtr,
          }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Settlement sync failed', 'error'),
          );
        }

        get().pushToast(
          isConfirmedImmediately
            ? 'Payment confirmed & balances updated'
            : 'Payment recorded as pending confirmation',
        );
        return st;
      },

      confirmSettlement: (settlementId, utr) => {
        const st = get().settlements.find((x) => x.id === settlementId);
        if (!st || st.status !== 'pending') return;
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        set((s) => ({
          settlements: s.settlements.map((x) =>
            x.id === settlementId
              ? { ...x, status: 'confirmed', confirmedBy: uid, confirmedAt: now, upiUtr: utr || x.upiUtr }
              : x,
          ),
          activityLogs: [
            {
              id: createId('act'),
              groupId: st.groupId,
              actorId: uid,
              entityType: 'settlement',
              entityId: settlementId,
              action: 'confirmed',
              summary: `${actor} confirmed receipt of ${formatINR(st.amountMinor)}`,
              amountMinor: st.amountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void respondSettlementCloud({ groupId: st.groupId, settlementId, action: 'confirm' }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Confirmation failed', 'error'),
          );
        }

        get().pushToast(`Confirmed ${formatINR(st.amountMinor)}`);
      },

      cancelSettlement: (settlementId) => {
        const st = get().settlements.find((x) => x.id === settlementId);
        if (!st || st.status === 'cancelled') return;
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        const actor = get().users.find((u) => u.id === uid)?.name ?? 'You';
        set((s) => ({
          settlements: s.settlements.map((x) =>
            x.id === settlementId ? { ...x, status: 'cancelled', cancelledAt: now } : x,
          ),
          activityLogs: [
            {
              id: createId('act'),
              groupId: st.groupId,
              actorId: uid,
              entityType: 'settlement',
              entityId: settlementId,
              action: 'cancelled',
              summary: `${actor} cancelled settlement of ${formatINR(st.amountMinor)} (audit logged)`,
              amountMinor: st.amountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void respondSettlementCloud({ groupId: st.groupId, settlementId, action: 'cancel' }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Cancel failed', 'error'),
          );
        }

        get().pushToast('Settlement cancelled & logged in history', 'info');
      },

      rejectSettlement: (settlementId) => {
        const st = get().settlements.find((x) => x.id === settlementId);
        if (!st || st.status !== 'pending') return;
        const uid = get().currentUserId;
        const now = new Date().toISOString();
        set((s) => ({
          settlements: s.settlements.map((x) =>
            x.id === settlementId ? { ...x, status: 'rejected' } : x,
          ),
          activityLogs: [
            {
              id: createId('act'),
              groupId: st.groupId,
              actorId: uid,
              entityType: 'settlement',
              entityId: settlementId,
              action: 'rejected',
              summary: `Marked ${formatINR(st.amountMinor)} payment as not received`,
              amountMinor: st.amountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
        }));
        if (isFirebaseConfigured) {
          void respondSettlementCloud({ groupId: st.groupId, settlementId, action: 'reject' }).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Reject failed', 'error'),
          );
        }

        get().pushToast('Settlement marked as not received', 'info');
      },

      sendPaymentReminder: (groupId, toUserId, amountMinor) => {
        const now = new Date().toISOString();
        const toName = get().users.find((u) => u.id === toUserId)?.name ?? 'Member';
        set((s) => ({
          activityLogs: [
            {
              id: createId('act'),
              groupId,
              actorId: s.currentUserId,
              entityType: 'member',
              entityId: toUserId,
              action: 'reminder_sent',
              summary: `Sent payment reminder to ${toName} for ${formatINR(amountMinor)}`,
              amountMinor,
              createdAt: now,
            },
            ...s.activityLogs,
          ],
          notifications: [
            {
              id: createId('n'),
              userId: s.currentUserId,
              groupId,
              type: 'payment_request',
              title: 'Reminder logged',
              body: `Payment request for ${formatINR(amountMinor)} sent to ${toName}.`,
              href: '/settle',
              createdAt: now,
            },
            ...s.notifications,
          ],
        }));
        if (isFirebaseConfigured) {
          void sendPaymentReminderCloud(groupId, toUserId, amountMinor).catch((err) =>
            get().pushToast(err instanceof Error ? err.message : 'Could not send reminder', 'error'),
          );
        }
        get().pushToast(`Reminder sent to ${toName}`);
      },

      markNotificationRead: (id) => {
        const now = new Date().toISOString();
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, readAt: n.readAt ?? now } : n)),
        }));
        if (isFirebaseConfigured) {
          void markNotificationReadCloud(id);
        }
      },

      markAllNotificationsRead: () => {
        const now = new Date().toISOString();
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, readAt: n.readAt ?? now })),
        }));
        if (isFirebaseConfigured) {
          void markAllNotificationsReadCloud();
        }
        get().pushToast('All notifications marked as read');
      },
    }),
    {
      name: 'splitu-web-prefs-v4',
      storage: createJSONStorage(() => localStorage),
      // Persist UI preferences ONLY — never auth session, user ID, or private group data.
      partialize: (s) => ({ notificationSettings: s.notificationSettings }),
    },
  ),
);
