import { create } from 'zustand';
import type { SplitType } from '@/core/money';

export interface DraftPayer {
  userId: string;
  amountText: string;
}

export interface DraftSplitEntry {
  userId: string;
  isIncluded: boolean;
  exactText: string;
  percentText: string;
  sharesText: string;
}

interface ExpenseDraftState {
  title: string;
  amountText: string;
  notes: string;
  categoryId: string | null;
  expenseDate: string;
  splitType: SplitType;
  selectedPayerId: string | null;
  isMultiPayer: boolean;
  payers: DraftPayer[];
  splits: DraftSplitEntry[];
  receiptLocalUri: string | null;
  reset: (memberIds: string[], defaultPayerId: string) => void;
  setField: <K extends keyof Omit<ExpenseDraftState, 'reset' | 'setField' | 'toggleSplitMember' | 'updateSplitEntry' | 'updatePayerAmount'>>(
    key: K,
    value: ExpenseDraftState[K],
  ) => void;
  toggleSplitMember: (userId: string) => void;
  updateSplitEntry: (userId: string, patch: Partial<DraftSplitEntry>) => void;
  updatePayerAmount: (userId: string, amountText: string) => void;
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const useExpenseDraftStore = create<ExpenseDraftState>((set) => ({
  title: '',
  amountText: '',
  notes: '',
  categoryId: null,
  expenseDate: todayIso(),
  splitType: 'equal',
  selectedPayerId: null,
  isMultiPayer: false,
  payers: [],
  splits: [],
  receiptLocalUri: null,
  reset: (memberIds, defaultPayerId) =>
    set({
      title: '',
      amountText: '',
      notes: '',
      categoryId: null,
      expenseDate: todayIso(),
      splitType: 'equal',
      selectedPayerId: defaultPayerId,
      isMultiPayer: false,
      receiptLocalUri: null,
      payers: memberIds.map((userId) => ({ userId, amountText: '' })),
      splits: memberIds.map((userId) => ({
        userId,
        isIncluded: true,
        exactText: '',
        percentText: memberIds.length > 0 ? (100 / memberIds.length).toFixed(2).replace(/\.00$/, '') : '',
        sharesText: '1',
      })),
    }),
  setField: (key, value) => set({ [key]: value } as Partial<ExpenseDraftState>),
  toggleSplitMember: (userId) =>
    set((state) => ({
      splits: state.splits.map((s) => (s.userId === userId ? { ...s, isIncluded: !s.isIncluded } : s)),
    })),
  updateSplitEntry: (userId, patch) =>
    set((state) => ({
      splits: state.splits.map((s) => (s.userId === userId ? { ...s, ...patch } : s)),
    })),
  updatePayerAmount: (userId, amountText) =>
    set((state) => ({
      payers: state.payers.map((p) => (p.userId === userId ? { ...p, amountText } : p)),
    })),
}));
