import { create } from 'zustand';

export interface PendingUpiIntent {
  groupId: string;
  fromUserId: string;
  toUserId: string;
  toUserName: string;
  toVpa: string;
  amountMinor: number;
  upiRefTr: string;
  note: string;
  launchedAt: number;
}

interface PendingUpiState {
  activeIntent: PendingUpiIntent | null;
  setActiveIntent: (intent: PendingUpiIntent | null) => void;
}

export const usePendingUpiStore = create<PendingUpiState>((set) => ({
  activeIntent: null,
  setActiveIntent: (activeIntent) => set({ activeIntent }),
}));
