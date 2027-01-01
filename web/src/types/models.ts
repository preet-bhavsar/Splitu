export type GroupCategory = 'Friends' | 'Travel' | 'Home' | 'Office' | 'Family' | 'Other';

export type ExpenseCategory =
  | 'Food & Dining'
  | 'Groceries'
  | 'Transport'
  | 'Stay & Rent'
  | 'Bills & Utilities'
  | 'Entertainment'
  | 'Shopping'
  | 'Flights & Trips'
  | 'Health'
  | 'Other';

export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';
export type SettlementMethod = 'upi' | 'cash' | 'bank' | 'other';
export type SettlementStatus = 'pending' | 'confirmed' | 'cancelled' | 'rejected';

export interface UserProfile {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone?: string;
  upiId?: string;
  photoURL?: string | null;
  currency: 'INR';
  avatarColor: string;
  createdAt: string;
}

export interface GroupMember {
  userId: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: string;
  removedAt?: string | null; // soft-remove preserves historical records
}

export interface GroupInvitation {
  id: string;
  groupId: string;
  code: string;
  invitedEmail?: string;
  createdBy: string;
  expiresAt: string;
  maxUses: number;
  useCount: number;
  status: 'active' | 'revoked' | 'exhausted';
  emailStatus?: 'sending' | 'submitted' | 'delivered' | 'failed' | 'link_only';
  emailId?: string | null;
  emailError?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  acceptedAt?: string | null;
  acceptedBy?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface InvitePreview {
  status: 'valid' | 'invalid' | 'expired' | 'revoked' | 'exhausted' | 'already_member';
  message?: string;
  group_id?: string;
  group_name?: string;
  group_description?: string | null;
  group_type?: string;
  currency?: string;
  member_count?: number;
  inviter_name?: string;
  expires_at?: string;
  max_uses?: number;
  uses_count?: number;
  created_at?: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  category: GroupCategory;
  currency: 'INR';
  simplifyDebts: boolean;
  createdBy: string;
  members: GroupMember[];
  createdAt: string;
  updatedAt: string;
}

export interface ExpensePayer {
  userId: string;
  paidAmountMinor: number;
}

export interface ExpenseSplit {
  userId: string;
  owedAmountMinor: number;
  percentageBps: number | null;
  shares: string | null;
  isIncluded: boolean;
}

export interface ExpenseReceipt {
  id: string;
  expenseId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string; // Firebase Storage download URL in cloud mode; data URL in local mode
  uploadedBy: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  totalAmountMinor: number;
  currency: 'INR';
  category: ExpenseCategory;
  splitType: SplitType;
  payers: ExpensePayer[];
  splits: ExpenseSplit[];
  expenseDate: string; // YYYY-MM-DD
  notes?: string;
  receipt?: ExpenseReceipt | null;
  createdBy: string;
  updatedBy: string;
  version: number;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Settlement {
  id: string;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  currency: 'INR';
  method: SettlementMethod;
  status: SettlementStatus;
  upiRefTr?: string;
  upiUtr?: string;
  note?: string;
  createdBy: string;
  confirmedBy?: string | null;
  paidAt: string;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  groupId?: string;
  actorId: string;
  entityType: 'expense' | 'settlement' | 'group' | 'member' | 'invite';
  entityId: string;
  action:
    | 'created'
    | 'updated'
    | 'deleted'
    | 'confirmed'
    | 'cancelled'
    | 'rejected'
    | 'joined'
    | 'removed'
    | 'reminder_sent';
  summary: string;
  amountMinor?: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  groupId?: string;
  entityId?: string;
  type:
    | 'group_invite'
    | 'expense_added'
    | 'expense_updated'
    | 'payment_request'
    | 'settlement_confirmed'
    | 'settlement_pending'
    | 'group_activity';
  title: string;
  body: string;
  href: string;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationSettings {
  expenseAdded: boolean;
  expenseUpdated: boolean;
  paymentRequests: boolean;
  settlementUpdates: boolean;
  groupActivity: boolean;
}
