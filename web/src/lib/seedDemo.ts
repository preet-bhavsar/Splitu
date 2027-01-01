import type {
  ActivityLog,
  Expense,
  Group,
  GroupInvitation,
  NotificationItem,
  Settlement,
  UserProfile,
} from '@/types/models';

export const DEMO_CURRENT_USER_ID = 'u_preet';

export function buildEmptyWorkspace(): {
  users: UserProfile[];
  groups: Group[];
  invitations: GroupInvitation[];
  expenses: Expense[];
  settlements: Settlement[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
} {
  return {
    users: [
      {
        id: 'u_preet',
        name: 'Preet Singh',
        email: 'preet@splitu.app',
        currency: 'INR',
        avatarColor: '#059669',
        createdAt: new Date().toISOString(),
      },
    ],
    groups: [],
    invitations: [],
    expenses: [],
    settlements: [],
    activityLogs: [],
    notifications: [],
  };
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function buildSeedData(): {
  users: UserProfile[];
  groups: Group[];
  invitations: GroupInvitation[];
  expenses: Expense[];
  settlements: Settlement[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
} {
  const users: UserProfile[] = [
    {
      id: 'u_preet',
      name: 'Preet Singh',
      email: 'preet@splitu.app',
      phone: '+91 98765 43210',
      upiId: 'preet.singh@okicici',
      currency: 'INR',
      avatarColor: '#059669',
      createdAt: isoDaysAgo(180),
    },
    {
      id: 'u_rahul',
      name: 'Rahul Sharma',
      email: 'rahul@splitu.app',
      phone: '+91 98111 22334',
      upiId: 'rahul.sharma@ybl',
      currency: 'INR',
      avatarColor: '#0284C7',
      createdAt: isoDaysAgo(170),
    },
    {
      id: 'u_aman',
      name: 'Aman Verma',
      email: 'aman@splitu.app',
      phone: '+91 98222 33445',
      upiId: 'aman.verma@okhdfcbank',
      currency: 'INR',
      avatarColor: '#7C3AED',
      createdAt: isoDaysAgo(160),
    },
    {
      id: 'u_priya',
      name: 'Priya Nair',
      email: 'priya@splitu.app',
      upiId: 'priya.nair@okaxis',
      currency: 'INR',
      avatarColor: '#E11D48',
      createdAt: isoDaysAgo(140),
    },
    {
      id: 'u_neha',
      name: 'Neha Kapoor',
      email: 'neha@splitu.app',
      upiId: 'neha.k@paytm',
      currency: 'INR',
      avatarColor: '#D97706',
      createdAt: isoDaysAgo(120),
    },
  ];

  const groups: Group[] = [
    {
      id: 'g_goa',
      name: 'Goa Weekend Trip',
      description: 'Beach villa, scooters, dinners, and water sports with the crew.',
      category: 'Travel',
      currency: 'INR',
      simplifyDebts: true,
      createdBy: 'u_preet',
      members: [
        { userId: 'u_preet', role: 'owner', joinedAt: isoDaysAgo(45) },
        { userId: 'u_rahul', role: 'member', joinedAt: isoDaysAgo(44) },
        { userId: 'u_aman', role: 'member', joinedAt: isoDaysAgo(44) },
        { userId: 'u_priya', role: 'member', joinedAt: isoDaysAgo(43) },
      ],
      createdAt: isoDaysAgo(45),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'g_flat',
      name: 'Indiranagar Flat 4B',
      description: 'Monthly rent, groceries, Wi-Fi, electricity, and house help.',
      category: 'Home',
      currency: 'INR',
      simplifyDebts: true,
      createdBy: 'u_preet',
      members: [
        { userId: 'u_preet', role: 'owner', joinedAt: isoDaysAgo(150) },
        { userId: 'u_rahul', role: 'admin', joinedAt: isoDaysAgo(150) },
        { userId: 'u_aman', role: 'member', joinedAt: isoDaysAgo(148) },
      ],
      createdAt: isoDaysAgo(150),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'g_office',
      name: 'Product Team Lunches',
      description: 'Friday lunches, coffee runs, and team celebrations.',
      category: 'Office',
      currency: 'INR',
      simplifyDebts: true,
      createdBy: 'u_priya',
      members: [
        { userId: 'u_priya', role: 'owner', joinedAt: isoDaysAgo(90) },
        { userId: 'u_preet', role: 'member', joinedAt: isoDaysAgo(90) },
        { userId: 'u_neha', role: 'member', joinedAt: isoDaysAgo(88) },
      ],
      createdAt: isoDaysAgo(90),
      updatedAt: isoDaysAgo(4),
    },
    {
      id: 'g_chain',
      name: 'Concert Tickets',
      description: 'Shows the Smart Settlement chain optimization in action.',
      category: 'Friends',
      currency: 'INR',
      simplifyDebts: true,
      createdBy: 'u_preet',
      members: [
        { userId: 'u_preet', role: 'owner', joinedAt: isoDaysAgo(20) },
        { userId: 'u_rahul', role: 'member', joinedAt: isoDaysAgo(20) },
        { userId: 'u_aman', role: 'member', joinedAt: isoDaysAgo(20) },
      ],
      createdAt: isoDaysAgo(20),
      updatedAt: isoDaysAgo(5),
    },
  ];

  const invitations: GroupInvitation[] = [
    {
      id: 'inv_goa1',
      groupId: 'g_goa',
      code: 'GOA2026A',
      createdBy: 'u_preet',
      expiresAt: isoDaysAgo(-14),
      maxUses: 10,
      useCount: 3,
      status: 'active',
      createdAt: isoDaysAgo(10),
    },
  ];

  const expenses: Expense[] = [
    // --- Smart Settlement Chain Example: Rahul owes Preet ₹500, Aman owes Rahul ₹500 ---
    {
      id: 'e_chain1',
      groupId: 'g_chain',
      title: 'Coldplay Pass (Rahul share)',
      totalAmountMinor: 50000,
      currency: 'INR',
      category: 'Entertainment',
      splitType: 'exact',
      payers: [{ userId: 'u_preet', paidAmountMinor: 50000 }],
      splits: [{ userId: 'u_rahul', owedAmountMinor: 50000, percentageBps: null, shares: null, isIncluded: true }],
      expenseDate: daysAgo(6),
      notes: 'Preet paid for Rahul’s add-on pass.',
      createdBy: 'u_preet',
      updatedBy: 'u_preet',
      version: 1,
      createdAt: isoDaysAgo(6),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: 'e_chain2',
      groupId: 'g_chain',
      title: 'Cab to Stadium (Aman share)',
      totalAmountMinor: 50000,
      currency: 'INR',
      category: 'Transport',
      splitType: 'exact',
      payers: [{ userId: 'u_rahul', paidAmountMinor: 50000 }],
      splits: [{ userId: 'u_aman', owedAmountMinor: 50000, percentageBps: null, shares: null, isIncluded: true }],
      expenseDate: daysAgo(5),
      notes: 'Rahul booked the Uber XL for Aman.',
      createdBy: 'u_rahul',
      updatedBy: 'u_rahul',
      version: 1,
      createdAt: isoDaysAgo(5),
      updatedAt: isoDaysAgo(5),
    },
    // --- Goa Trip ---
    {
      id: 'e_goa_villa',
      groupId: 'g_goa',
      title: 'Airbnb Beach Villa (2 Nights)',
      totalAmountMinor: 1600000, // ₹16,000
      currency: 'INR',
      category: 'Stay & Rent',
      splitType: 'equal',
      payers: [{ userId: 'u_preet', paidAmountMinor: 1600000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 400000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 400000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 400000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_priya', owedAmountMinor: 400000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(12),
      notes: 'Booking confirmation #GOA-8821.',
      createdBy: 'u_preet',
      updatedBy: 'u_preet',
      version: 1,
      createdAt: isoDaysAgo(12),
      updatedAt: isoDaysAgo(12),
    },
    {
      id: 'e_goa_dinner',
      groupId: 'g_goa',
      title: 'Dinner at Thalassa',
      totalAmountMinor: 640000, // ₹6,400
      currency: 'INR',
      category: 'Food & Dining',
      splitType: 'shares',
      payers: [{ userId: 'u_rahul', paidAmountMinor: 640000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 160000, percentageBps: null, shares: '1', isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 160000, percentageBps: null, shares: '1', isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 240000, percentageBps: null, shares: '1.5', isIncluded: true },
        { userId: 'u_priya', owedAmountMinor: 80000, percentageBps: null, shares: '0.5', isIncluded: true },
      ],
      expenseDate: daysAgo(10),
      createdBy: 'u_rahul',
      updatedBy: 'u_rahul',
      version: 1,
      createdAt: isoDaysAgo(10),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: 'e_goa_scooter',
      groupId: 'g_goa',
      title: 'Scooter Rentals & Fuel',
      totalAmountMinor: 280000, // ₹2,800
      currency: 'INR',
      category: 'Transport',
      splitType: 'equal',
      payers: [{ userId: 'u_priya', paidAmountMinor: 280000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 70000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 70000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 70000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_priya', owedAmountMinor: 70000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(9),
      createdBy: 'u_priya',
      updatedBy: 'u_priya',
      version: 1,
      createdAt: isoDaysAgo(9),
      updatedAt: isoDaysAgo(9),
    },
    // --- Flat 4B ---
    {
      id: 'e_flat_wifi',
      groupId: 'g_flat',
      title: 'ACT Fibernet & Electricity',
      totalAmountMinor: 420000, // ₹4,200
      currency: 'INR',
      category: 'Bills & Utilities',
      splitType: 'equal',
      payers: [{ userId: 'u_rahul', paidAmountMinor: 420000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 140000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 140000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 140000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(18),
      createdBy: 'u_rahul',
      updatedBy: 'u_rahul',
      version: 1,
      createdAt: isoDaysAgo(18),
      updatedAt: isoDaysAgo(18),
    },
    {
      id: 'e_flat_groceries',
      groupId: 'g_flat',
      title: 'Weekly Blinkit Groceries',
      totalAmountMinor: 270000, // ₹2,700
      currency: 'INR',
      category: 'Groceries',
      splitType: 'percentage',
      payers: [{ userId: 'u_preet', paidAmountMinor: 270000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 108000, percentageBps: 4000, shares: null, isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 81000, percentageBps: 3000, shares: null, isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 81000, percentageBps: 3000, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(3),
      createdBy: 'u_preet',
      updatedBy: 'u_preet',
      version: 1,
      createdAt: isoDaysAgo(3),
      updatedAt: isoDaysAgo(3),
    },
    // --- Prior months for trend analytics ---
    {
      id: 'e_flat_prev1',
      groupId: 'g_flat',
      title: 'Last Month Groceries',
      totalAmountMinor: 510000,
      currency: 'INR',
      category: 'Groceries',
      splitType: 'equal',
      payers: [{ userId: 'u_aman', paidAmountMinor: 510000 }],
      splits: [
        { userId: 'u_preet', owedAmountMinor: 170000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_rahul', owedAmountMinor: 170000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_aman', owedAmountMinor: 170000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(40),
      createdBy: 'u_aman',
      updatedBy: 'u_aman',
      version: 1,
      createdAt: isoDaysAgo(40),
      updatedAt: isoDaysAgo(40),
    },
    {
      id: 'e_office_prev',
      groupId: 'g_office',
      title: 'Team Sushi Lunch',
      totalAmountMinor: 360000,
      currency: 'INR',
      category: 'Food & Dining',
      splitType: 'equal',
      payers: [{ userId: 'u_priya', paidAmountMinor: 360000 }],
      splits: [
        { userId: 'u_priya', owedAmountMinor: 120000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_preet', owedAmountMinor: 120000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_neha', owedAmountMinor: 120000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(70),
      createdBy: 'u_priya',
      updatedBy: 'u_priya',
      version: 1,
      createdAt: isoDaysAgo(70),
      updatedAt: isoDaysAgo(70),
    },
    {
      id: 'e_office_coffee',
      groupId: 'g_office',
      title: 'Third Wave Coffee Run',
      totalAmountMinor: 96000,
      currency: 'INR',
      category: 'Food & Dining',
      splitType: 'equal',
      payers: [{ userId: 'u_preet', paidAmountMinor: 96000 }],
      splits: [
        { userId: 'u_priya', owedAmountMinor: 32000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_preet', owedAmountMinor: 32000, percentageBps: null, shares: null, isIncluded: true },
        { userId: 'u_neha', owedAmountMinor: 32000, percentageBps: null, shares: null, isIncluded: true },
      ],
      expenseDate: daysAgo(4),
      createdBy: 'u_preet',
      updatedBy: 'u_preet',
      version: 1,
      createdAt: isoDaysAgo(4),
      updatedAt: isoDaysAgo(4),
    },
  ];

  const settlements: Settlement[] = [
    {
      id: 'st_1',
      groupId: 'g_goa',
      fromUserId: 'u_priya',
      toUserId: 'u_preet',
      amountMinor: 200000, // ₹2,000 confirmed partial settlement
      currency: 'INR',
      method: 'upi',
      status: 'confirmed',
      upiRefTr: 'SPLGOA9912A',
      upiUtr: '435612987654',
      note: 'Partial settlement for villa',
      createdBy: 'u_priya',
      confirmedBy: 'u_preet',
      paidAt: isoDaysAgo(7),
      confirmedAt: isoDaysAgo(7),
      createdAt: isoDaysAgo(7),
    },
    {
      id: 'st_2',
      groupId: 'g_goa',
      fromUserId: 'u_aman',
      toUserId: 'u_preet',
      amountMinor: 150000, // ₹1,500 pending awaiting Preet's confirmation
      currency: 'INR',
      method: 'upi',
      status: 'pending',
      upiRefTr: 'SPLGOA8823B',
      upiUtr: '435699112233',
      note: 'Sent via GPay, please confirm',
      createdBy: 'u_aman',
      paidAt: isoDaysAgo(1),
      createdAt: isoDaysAgo(1),
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'act_1',
      groupId: 'g_goa',
      actorId: 'u_aman',
      entityType: 'settlement',
      entityId: 'st_2',
      action: 'created',
      summary: 'Aman Verma recorded a ₹1,500.00 UPI payment to Preet Singh (pending confirmation)',
      amountMinor: 150000,
      createdAt: isoDaysAgo(1),
    },
    {
      id: 'act_2',
      groupId: 'g_flat',
      actorId: 'u_preet',
      entityType: 'expense',
      entityId: 'e_flat_groceries',
      action: 'created',
      summary: 'Preet Singh added "Weekly Blinkit Groceries" (percentage split)',
      amountMinor: 270000,
      createdAt: isoDaysAgo(3),
    },
    {
      id: 'act_3',
      groupId: 'g_office',
      actorId: 'u_preet',
      entityType: 'expense',
      entityId: 'e_office_coffee',
      action: 'created',
      summary: 'Preet Singh added "Third Wave Coffee Run"',
      amountMinor: 96000,
      createdAt: isoDaysAgo(4),
    },
    {
      id: 'act_4',
      groupId: 'g_goa',
      actorId: 'u_preet',
      entityType: 'settlement',
      entityId: 'st_1',
      action: 'confirmed',
      summary: 'Preet Singh confirmed ₹2,000.00 payment from Priya Nair',
      amountMinor: 200000,
      createdAt: isoDaysAgo(7),
    },
    {
      id: 'act_5',
      groupId: 'g_goa',
      actorId: 'u_preet',
      entityType: 'expense',
      entityId: 'e_goa_villa',
      action: 'created',
      summary: 'Preet Singh added "Airbnb Beach Villa (2 Nights)"',
      amountMinor: 1600000,
      createdAt: isoDaysAgo(12),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'n_1',
      userId: 'u_preet',
      groupId: 'g_goa',
      entityId: 'st_2',
      type: 'settlement_pending',
      title: 'Confirm payment received',
      body: 'Aman Verma marked ₹1,500.00 as paid via UPI in Goa Weekend Trip.',
      href: '/settle',
      createdAt: isoDaysAgo(1),
    },
    {
      id: 'n_2',
      userId: 'u_preet',
      groupId: 'g_goa',
      entityId: 'e_goa_dinner',
      type: 'expense_added',
      title: 'New expense in Goa Weekend Trip',
      body: 'Rahul Sharma added "Dinner at Thalassa" (₹6,400.00, split by shares).',
      href: '/expenses/e_goa_dinner',
      createdAt: isoDaysAgo(10),
    },
    {
      id: 'n_3',
      userId: 'u_preet',
      groupId: 'g_flat',
      entityId: 'e_flat_wifi',
      type: 'expense_updated',
      title: 'Flat utility bill added',
      body: 'Rahul Sharma added "ACT Fibernet & Electricity" (your share: ₹1,400.00).',
      href: '/expenses/e_flat_wifi',
      readAt: isoDaysAgo(15),
      createdAt: isoDaysAgo(18),
    },
  ];

  return { users, groups, invitations, expenses, settlements, activityLogs, notifications };
}
