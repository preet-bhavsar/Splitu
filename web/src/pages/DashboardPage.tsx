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
      <Card className="bg-gradient-to-br from-[#24160E] via-[#171719] to-[#171719] border-[#FF7A00]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#FFB366]">
              Overall Net Balance
            </span>
            <Scale size={18} className="text-[#FF7A00]" />
          </div>
          <MoneyText
            paise={dashboardStats.overallNet}
            showSign
            className="mt-2 block text-3xl font-extrabold text-white"
          />
          <p className="mt-1.5 text-xs text-[#A1A1AA]">
            {dashboardStats.overallNet > 0
              ? 'Overall, friends owe you money'
              : dashboardStats.overallNet < 0
                ? 'Overall, you owe money to friends'
                : 'You are all settled up!'}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#A1A1AA]">
              Total Owed to You
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#22C55E]/15 text-[#22C55E]">
              <ArrowDownLeft size={16} />
            </div>
          </div>
          <MoneyText paise={dashboardStats.totalOwedToYou} className="mt-2 block text-2xl font-extrabold text-[#22C55E]" />
          <p className="mt-1 text-xs text-[#A1A1AA]">Across groups with positive balance</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#A1A1AA]">
              Total You Owe
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F04438]/10 text-[#F04438]">
              <ArrowUpRight size={16} />
            </div>
          </div>
          <MoneyText paise={dashboardStats.totalYouOwe} className="mt-2 block text-2xl font-extrabold text-[#F04438]" />
          <p className="mt-1 text-xs text-[#A1A1AA]">Pending settlements excluded until confirmed</p>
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
                className="flex flex-col justify-between gap-4 border-[#FF7A00]/35 bg-[#FF7A00]/10 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={userName(st.fromUserId)} color={users.find((u) => u.id === st.fromUserId)?.avatarColor} size="sm" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-white">
                        {userName(st.fromUserId)} → {userName(st.toUserId)}
                      </p>
                      <Badge tone="amber">Pending confirmation</Badge>
                    </div>
                    <p className="text-xs text-[#A1A1AA]">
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
              <h2 className="text-base font-bold text-white">Monthly Expense Overview</h2>
              <p className="text-xs text-[#A1A1AA]">Your share vs total paid (settlements excluded)</p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9933]">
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#303034" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#A1A1AA' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${v}`} />
                  <Tooltip
                    formatter={(val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                    contentStyle={{ backgroundColor: '#171719', borderRadius: 12, borderColor: '#303034', color: '#FFFFFF' }}
                    itemStyle={{ color: '#FFFFFF' }}
                    cursor={{ fill: 'rgba(255,122,0,0.08)' }}
                  />
                  <Bar dataKey="share" name="My Share" fill="#FF7A00" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="paid" name="Paid by Me" fill="#F04438" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Your Groups</h2>
            <Link to="/groups" className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9933]">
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
                  className="flex items-center justify-between rounded-xl border border-[#303034] bg-[#222225]/70 px-3.5 py-3 transition-colors hover:border-[#FF7A00]/50 hover:bg-[#FF7A00]/10"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{group.name}</p>
                    <p className="text-xs text-[#A1A1AA]">
                      {group.category} · {activeMembers} members
                    </p>
                  </div>
                  <div className="ml-3 flex items-center gap-1.5 text-right">
                    <div>
                      <MoneyText paise={myNet} colored showSign className="text-sm" />
                      <p className="text-[11px] text-[#A1A1AA]">
                        {myNet > 0 ? 'owed to you' : myNet < 0 ? 'you owe' : 'settled'}
                      </p>
                    </div>
                    <ChevronRight size={15} className="text-[#71717A]" />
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
            <h2 className="text-base font-bold text-white">Recent Transactions</h2>
            <p className="text-xs text-[#A1A1AA]">Latest expenses recorded across your groups</p>
          </div>
          <Link to="/history" className="text-xs font-semibold text-[#FF7A00] hover:text-[#FF9933]">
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
          <div className="divide-y divide-[#303034]">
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
                  className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-[#222225] -mx-2 px-2 rounded-xl"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF7A00]/15 text-[#FF7A00]">
                      <Receipt size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{exp.title}</p>
                      <p className="truncate text-xs text-[#A1A1AA]">
                        {group?.name ?? 'Group'} · Paid by {payerName} · {formatDateShort(exp.expenseDate)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <MoneyText paise={exp.totalAmountMinor} className="text-sm text-white" />
                    <p className="text-xs text-[#A1A1AA]">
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
