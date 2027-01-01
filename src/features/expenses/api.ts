import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/lib/firebase';
import { queryKeys } from '@/lib/queryKeys';
import type { CategoryRow, ExpenseRow, SplitType } from '@/types/database.types';

const DEFAULT_CATEGORIES: CategoryRow[] = [
  { id: 'Food & Dining', group_id: null, slug: 'food', name: 'Food & Dining', icon: 'utensils', color_token: 'emerald', is_system: true, sort_order: 10 },
  { id: 'Groceries', group_id: null, slug: 'groceries', name: 'Groceries', icon: 'shopping-basket', color_token: 'teal', is_system: true, sort_order: 20 },
  { id: 'Transport', group_id: null, slug: 'transport', name: 'Transport', icon: 'car', color_token: 'sky', is_system: true, sort_order: 30 },
  { id: 'Stay & Rent', group_id: null, slug: 'stay', name: 'Stay & Rent', icon: 'home', color_token: 'indigo', is_system: true, sort_order: 40 },
  { id: 'Bills & Utilities', group_id: null, slug: 'utilities', name: 'Bills & Utilities', icon: 'zap', color_token: 'amber', is_system: true, sort_order: 50 },
  { id: 'Entertainment', group_id: null, slug: 'entertainment', name: 'Entertainment', icon: 'film', color_token: 'purple', is_system: true, sort_order: 60 },
  { id: 'Shopping', group_id: null, slug: 'shopping', name: 'Shopping', icon: 'shopping-bag', color_token: 'rose', is_system: true, sort_order: 70 },
  { id: 'Flights & Trips', group_id: null, slug: 'travel', name: 'Flights & Trips', icon: 'plane', color_token: 'cyan', is_system: true, sort_order: 80 },
  { id: 'Health', group_id: null, slug: 'health', name: 'Health', icon: 'heart-pulse', color_token: 'red', is_system: true, sort_order: 90 },
  { id: 'Other', group_id: null, slug: 'other', name: 'Other', icon: 'receipt', color_token: 'slate', is_system: true, sort_order: 100 },
];

function mapExpense(id: string, groupId: string, d: Record<string, unknown>): ExpenseRow {
  const payers = (d.payers as Array<{ userId: string; paidAmountMinor: number }>) ?? [];
  const splits =
    (d.splits as Array<{
      userId: string;
      owedAmountMinor: number;
      percentageBps: number | null;
      shares: string | null;
      isIncluded: boolean;
    }>) ?? [];

  return {
    id,
    group_id: groupId,
    title: String(d.title ?? ''),
    notes: (d.notes as string | null) ?? null,
    total_amount_minor: Number(d.totalAmountMinor ?? 0),
    currency: String(d.currency ?? 'INR'),
    split_type: (d.splitType as SplitType) ?? 'equal',
    category_id: String(d.category ?? 'Other'),
    expense_date: String(d.expenseDate ?? ''),
    receipt_path: ((d.receipt as { storagePath?: string } | null)?.storagePath ?? null),
    created_by: String(d.createdBy ?? ''),
    updated_by: String(d.updatedBy ?? ''),
    version: Number(d.version ?? 1),
    idempotency_key: null,
    deleted_at: (d.deletedAt as string | null) ?? null,
    created_at: String(d.createdAt ?? ''),
    updated_at: String(d.updatedAt ?? ''),
    payers: payers.map((p) => ({ user_id: p.userId, paid_amount_minor: Number(p.paidAmountMinor) })),
    splits: splits.map((s) => ({
      user_id: s.userId,
      owed_amount_minor: Number(s.owedAmountMinor),
      percentage_bps: s.percentageBps ?? null,
      shares: s.shares ?? null,
      is_included: Boolean(s.isIncluded),
    })),
    category: { id: String(d.category ?? 'Other'), name: String(d.category ?? 'Other'), icon: 'receipt', color_token: 'emerald' },
  };
}

export function useCategories(groupId?: string) {
  return useQuery({
    queryKey: queryKeys.categories(groupId),
    queryFn: async (): Promise<CategoryRow[]> => DEFAULT_CATEGORIES,
  });
}

export function useGroupExpenses(groupId: string) {
  return useQuery({
    queryKey: queryKeys.groupExpenses(groupId),
    enabled: Boolean(groupId && db),
    queryFn: async (): Promise<ExpenseRow[]> => {
      if (!db) return [];
      const snap = await getDocs(collection(db, 'groups', groupId, 'expenses'));
      return snap.docs
        .map((d) => mapExpense(d.id, groupId, d.data() as Record<string, unknown>))
        .filter((e) => !e.deleted_at)
        .sort((a, b) => b.expense_date.localeCompare(a.expense_date));
    },
  });
}

export function useExpenseDetail(expenseId: string, groupId?: string) {
  return useQuery({
    queryKey: queryKeys.expense(expenseId),
    enabled: Boolean(expenseId && groupId && db),
    queryFn: async (): Promise<ExpenseRow> => {
      if (!db || !groupId) throw new Error('Expense unavailable');
      const snap = await getDoc(doc(db, 'groups', groupId, 'expenses', expenseId));
      if (!snap.exists()) throw new Error('Expense not found');
      return mapExpense(snap.id, groupId, snap.data() as Record<string, unknown>);
    },
  });
}

export interface CreateExpensePayload {
  groupId: string;
  title: string;
  totalAmountMinor: number;
  splitType: SplitType;
  payers: Array<{ user_id: string; paid_amount_minor: number }>;
  splits: Array<{
    user_id: string;
    owed_amount_minor: number;
    percentage_bps: number | null;
    shares: string | null;
    is_included: boolean;
  }>;
  categoryId?: string | null;
  expenseDate?: string;
  notes?: string | null;
  receiptPath?: string | null;
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateExpensePayload): Promise<string> => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable<Record<string, unknown>, { id: string }>(functions, 'saveExpenseAtomic');
      const res = await fn({
        groupId: input.groupId,
        title: input.title,
        totalAmountMinor: input.totalAmountMinor,
        category: input.categoryId ?? 'Other',
        splitType: input.splitType,
        payers: input.payers.map((p) => ({ userId: p.user_id, paidAmountMinor: p.paid_amount_minor })),
        splits: input.splits.map((s) => ({
          userId: s.user_id,
          owedAmountMinor: s.owed_amount_minor,
          percentageBps: s.percentage_bps,
          shares: s.shares,
          isIncluded: s.is_included,
        })),
        expenseDate: input.expenseDate ?? new Date().toISOString().slice(0, 10),
        notes: input.notes ?? null,
        receipt: input.receiptPath ? { storagePath: input.receiptPath } : null,
      });
      return res.data.id;
    },
    onSuccess: (_id, vars) => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupExpenses(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activity(vars.groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
      void qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useDeleteExpense(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (expenseId: string) => {
      if (!functions) throw new Error('Firebase Functions not configured');
      const fn = httpsCallable(functions, 'deleteExpenseAtomic');
      await fn({ groupId, expenseId });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.groupExpenses(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.groupBalances(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activity(groupId) });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard() });
      void qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}
