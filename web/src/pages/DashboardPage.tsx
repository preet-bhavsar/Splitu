import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  FolderPlus,
  Plus,
  Receipt,
  Scale,
  Users,
  X,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, MoneyText, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { computeDetailedBalances, formatINR } from '@/core/money';
import { formatDateShort } from '@/lib/utils';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    currentUserId,
    users,
    groups,
    expenses,
    settlements,
    confirmSettlement,
    rejectSettlement,
  } = useAppStore();

  const currentUser = users.find((u) => u.id === currentUserId);
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? 'Member';

  // Dynamically calculate EVERY dashboard figure from actual expense & settlement records
  const dashboardStats = useMemo(() => {
    let totalOwedToYou = 0;
    let totalYouOwe = 0;
    const groupRows = groups.map((g) => {
      const gExp = expenses.filter((e) => e.groupId === g.id && !e.deletedAt);
      const gSet = settlements.filter((s) => s.groupId === g.id);
      const balances = computeDetailedBalances(gExp, gSet);
      const myNet = balances.get(currentUserId)?.netMinor ?? 0;
      if (myNet > 0) totalOwedToYou += myNet;
      if (myNet < 0) totalYouOwe += Math.abs(myNet);
      return {
        group: g,
        expenseCount: gExp.length,
        myNet,
        activeMembers: g.members.filter((m) => !m.removedAt).length,
      };
    });

    // Monthly spending overview (my share vs total paid)
    const monthBuckets = new Map<string, { month: string; share: number; paid: number }>();
    for (const e of expenses) {
      if (e.deletedAt) continue;
      const key = e.expenseDate.slice(0, 7);
      const d = new Date(`${key}-01`);
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const bucket = monthBuckets.get(key) ?? { month: label, share: 0, paid: 0 };
      const mySplit = e.splits.find((s) => s.userId === currentUserId)?.owedAmountMinor ?? 0;
      const myPaid = e.payers.find((p) => p.userId === currentUserId)?.paidAmountMinor ?? 0;
      bucket.share += mySplit / 100;
      bucket.paid += myPaid / 100;
      monthBuckets.set(key, bucket);
    }
    const monthlyChart = [...monthBuckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    return {
      totalOwedToYou,
      totalYouOwe,
      overallNet: totalOwedToYou - totalYouOwe,
      groupRows,
      monthlyChart,
    };
  }, [groups, expenses, settlements, currentUserId]);

  const pendingSettlements = settlements.filter((s) => s.status === 'pending');
  const recentExpenses = expenses.filter((e) => !e.deletedAt).slice(0, 5);

  return (
    <div>
      <PageHeader
        title={`Good day, ${currentUser?.name.split(' ')[0] ?? 'there'}`}
        subtitle="Here is your live summary calculated directly from expenses and confirmed settlements."
        action={
          <>
            <Button variant="outline" onClick={() => navigate('/groups/new')}>
              <FolderPlus size={16} />
              Create Group
            </Button>
            <Button onClick={() => navigate('/expenses/new')}>
              <Plus size={16} />
              Quick Add Expense
            </Button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-emerald-600 text-white border-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-100">
              Overall Net Balance
            </span>
            <Scale size={18} className="text-emerald-200" />
          </div>
          <MoneyText
            paise={dashboardStats.overallNet}
            showSign
            className="mt-2 block text-3xl font-extrabold text-white"
          />
          <p className="mt-1.5 text-xs text-emerald-100">
            {dashboardStats.overallNet > 0
              ? 'Overall, friends owe you money'
              : dashboardStats.overallNet < 0
                ? 'Overall, you owe money to friends'
                : 'You are all settled up!'}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Owed to You
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ArrowDownLeft size={16} />
            </div>
          </div>
          <MoneyText paise={dashboardStats.totalOwedToYou} className="mt-2 block text-2xl font-extrabold text-emerald-600" />
          <p className="mt-1 text-xs text-slate-500">Across groups with positive balance</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total You Owe
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <MoneyText paise={dashboardStats.totalYouOwe} className="mt-2 block text-2xl font-extrabold text-rose-600" />
          <p className="mt-1 text-xs text-slate-500">Pending settlements excluded until confirmed</p>
        </Card>
      </div>

      {/* Pending Settlements Banner */}
      {pendingSettlements.length > 0 ? (
        <div className="mt-6 space-y-3">
          {pendingSettlements.map((st) => {
            const isPayee = st.toUserId === currentUserId;
            return (
              <Card
                key={st.id}
                className="flex flex-col justify-between gap-4 border-amber-200 bg-amber-50/60 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={userName(st.fromUserId)} color={users.find((u) => u.id === st.fromUserId)?.avatarColor} size="sm" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        {userName(st.fromUserId)} → {userName(st.toUserId)}
                      </p>
                      <Badge tone="amber">Pending confirmation</Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      {formatINR(st.amountMinor)} via {st.method.toUpperCase()}
                      {st.upiUtr ? ` · UTR ${st.upiUtr}` : ''}
                    </p>
                  </div>
                </div>
                {isPayee ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => confirmSettlement(st.id)}>
                      <Check size={14} /> Confirm Received
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => rejectSettlement(st.id)}>
                      <X size={14} /> Reject
                    </Button>
                  </div>
                ) : (
                  <Link to="/settle">
                    <Button size="sm" variant="outline">View</Button>
                  </Link>
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Main Grid: Chart + Groups */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Monthly Expense Overview</h2>
              <p className="text-xs text-slate-500">Your share vs total paid (settlements excluded)</p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              Full Analytics →
            </Link>
          </div>
          {dashboardStats.monthlyChart.length === 0 ? (
            <EmptyState
              icon={<Receipt size={22} />}
              title="No expenses yet"
              description="Add your first shared expense to see monthly trends."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboardStats.monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${v}`} />
                  <Tooltip
                    formatter={(val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                    contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0' }}
                  />
                  <Bar dataKey="share" name="My Share" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="paid" name="Paid by Me" fill="#A7F3D0" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Your Groups</h2>
            <Link to="/groups" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              View all
            </Link>
          </div>
          {dashboardStats.groupRows.length === 0 ? (
            <EmptyState
              icon={<Users size={22} />}
              title="No groups"
              description="Create a group to split expenses."
              action={<Button size="sm" onClick={() => navigate('/groups/new')}>Create Group</Button>}
            />
          ) : (
            <div className="space-y-2.5">
              {dashboardStats.groupRows.slice(0, 5).map(({ group, myNet, activeMembers }) => (
                <Link
                  key={group.id}
                  to={`/groups/${group.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{group.name}</p>
                    <p className="text-xs text-slate-500">
                      {group.category} · {activeMembers} members
                    </p>
                  </div>
                  <div className="ml-3 flex items-center gap-1.5 text-right">
                    <div>
                      <MoneyText paise={myNet} colored showSign className="text-sm" />
                      <p className="text-[11px] text-slate-500">
                        {myNet > 0 ? 'owed to you' : myNet < 0 ? 'you owe' : 'settled'}
                      </p>
                    </div>
                    <ChevronRight size={15} className="text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Transactions</h2>
            <p className="text-xs text-slate-500">Latest expenses recorded across your groups</p>
          </div>
          <Link to="/history" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
            Full History →
          </Link>
        </div>

        {recentExpenses.length === 0 ? (
          <EmptyState
            icon={<Receipt size={22} />}
            title="No transactions yet"
            description="Add an expense to track shared spending."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {recentExpenses.map((exp) => {
              const group = groups.find((g) => g.id === exp.groupId);
              const payerName =
                exp.payers.length === 1
                  ? userName(exp.payers[0].userId)
                  : `${exp.payers.length} people`;
              const myShare = exp.splits.find((s) => s.userId === currentUserId)?.owedAmountMinor ?? 0;
              return (
                <Link
                  key={exp.id}
                  to={`/expenses/${exp.id}`}
                  className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-slate-50 -mx-2 px-2 rounded-xl"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Receipt size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{exp.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {group?.name ?? 'Group'} · Paid by {payerName} · {formatDateShort(exp.expenseDate)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <MoneyText paise={exp.totalAmountMinor} className="text-sm text-slate-900" />
                    <p className="text-xs text-slate-500">
                      Your share: {formatINR(myShare)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
