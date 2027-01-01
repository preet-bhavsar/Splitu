/**
 * Shared TypeScript types matching Cloud Firestore collections in web/ & mobile.
 */

export type GroupType = 'trip' | 'home' | 'couple' | 'event' | 'other';
export type MemberRole = 'owner' | 'admin' | 'member';
export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';
export type SettlementMethod = 'upi' | 'cash' | 'bank' | 'other';
export type SettlementStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface NotificationPrefs {
  expense_added: boolean;
  expense_updated: boolean;
  settlement_activity: boolean;
  group_invites: boolean;
  payment_reminders: boolean;
}

export interface ProfileRow {
  id: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  avatar_path: string | null;
  upi_id: string | null;
  default_currency: string;
  notification_prefs: NotificationPrefs;
  onboarding_completed: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  type: GroupType;
  currency: string;
  simplify_debts: boolean;
  cover_path: string | null;
  created_by: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GroupMemberRow {
  group_id: string;
  user_id: string;
  role: MemberRole;
  member_display_name: string | null;
  is_muted: boolean;
  joined_at: string;
  left_at: string | null;
  profile?: Pick<ProfileRow, 'id' | 'display_name' | 'avatar_path' | 'upi_id' | 'email'>;
}

export interface CategoryRow {
  id: string;
  group_id: string | null;
  slug: string;
  name: string;
  icon: string;
  color_token: string;
  is_system: boolean;
  sort_order: number;
}

export interface ExpenseRow {
  id: string;
  group_id: string;
  title: string;
  notes: string | null;
  total_amount_minor: number;
  currency: string;
  split_type: SplitType;
  category_id: string | null;
  expense_date: string;
  receipt_path: string | null;
  created_by: string;
  updated_by: string;
  version: number;
  idempotency_key: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  payers?: Array<{ user_id: string; paid_amount_minor: number }>;
  splits?: Array<{
    user_id: string;
    owed_amount_minor: number;
    percentage_bps: number | null;
    shares: string | null;
    is_included: boolean;
  }>;
  category?: Pick<CategoryRow, 'id' | 'name' | 'icon' | 'color_token'> | null;
}

export interface SettlementRow {
  id: string;
  group_id: string;
  from_user_id: string;
  to_user_id: string;
  amount_minor: number;
  currency: string;
  method: SettlementMethod;
  status: SettlementStatus;
  upi_ref_tr: string | null;
  upi_utr: string | null;
  note: string | null;
  created_by: string;
  confirmed_by: string | null;
  paid_at: string;
  confirmed_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLogRow {
  id: string;
  group_id: string;
  actor_id: string;
  entity_type: 'expense' | 'settlement' | 'group' | 'member';
  entity_id: string;
  action: string;
  metadata: Record<string, unknown>;
  created_at: string;
  group?: Pick<GroupRow, 'id' | 'name'>;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  group_id: string | null;
  type:
    | 'expense_added'
    | 'expense_updated'
    | 'expense_deleted'
    | 'settlement_pending'
    | 'settlement_confirmed'
    | 'settlement_rejected'
    | 'member_joined'
    | 'payment_reminder';
  title: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface GroupBalanceRow {
  user_id: string;
  display_name: string;
  avatar_path: string | null;
  upi_id: string | null;
  total_paid_minor: number;
  total_owed_minor: number;
  settlements_sent_minor: number;
  settlements_received_minor: number;
  net_balance_minor: number;
  pending_outgoing_minor: number;
  pending_incoming_minor: number;
}

export interface DashboardSummary {
  currency_totals: Array<{
    currency: string;
    owed_to_you_minor: number;
    you_owe_minor: number;
    net_minor: number;
  }>;
  groups: Array<{
    group_id: string;
    name: string;
    type: GroupType;
    currency: string;
    net_balance_minor: number;
  }>;
  pending_confirmations: number;
}

export interface SpendingAnalytics {
  total_share_minor: number;
  total_paid_minor: number;
  expense_count: number;
  by_category: Array<{
    category_name: string;
    icon: string;
    color_token: string;
    share_minor: number;
    paid_minor: number;
  }>;
  by_month: Array<{
    month_key: string;
    share_minor: number;
    paid_minor: number;
  }>;
  by_group: Array<{
    group_id: string;
    group_name: string;
    share_minor: number;
    paid_minor: number;
  }>;
}
