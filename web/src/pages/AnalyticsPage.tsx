import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, MoneyText, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

const COLORS = ['#059669', '#0D9488', '#0284C7', '#6366F1', '#D97706', '#E11D48', '#8B5CF6', '#64748B'];

export function AnalyticsPage() {
  const { expenses, settlements, groups, users, currentUserId } = useAppStore();

  const stats = useMemo(() => {
    const active = expenses.filter((e) => !e.deletedAt);
    const totalMoneyPaid =
      active.reduce(
        (s, e) => s + (e.payers.find((p) => p.userId === currentUserId)?.paidAmountMinor ?? 0),
        0,
      ) +
      settlements
        .filter((s) => s.status === 'confirmed' && s.fromUserId === currentUserId)
        .reduce((a, s) => a + s.amountMinor, 0);

    const totalMoneyReceived = settlements
      .filter((s) => s.status === 'confirmed' && s.toUserId === currentUserId)
      .reduce((a, s) => a + s.amountMinor, 0);

    const myTotalShare = active.reduce(
      (s, e) => s + (e.splits.find((x) => x.userId === currentUserId)?.owedAmountMinor ?? 0),
      0,
    );

    const byMonth = new Map<string, { label: string; total: number; myShare: number }>();
    const byCategory = new Map<string, number>();
    const byGroup = new Map<string, number>();
    const byPerson = new Map<string, number>();

    for (const e of active) {
      const key = e.expenseDate.slice(0, 7);
      const label = new Date(`${key}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const mb = byMonth.get(key) ?? { label, total: 0, myShare: 0 };
      mb.total += e.totalAmountMinor / 100;
      mb.myShare += (e.splits.find((s) => s.userId === currentUserId)?.owedAmountMinor ?? 0) / 100;
      byMonth.set(key, mb);

      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.totalAmountMinor / 100);
      const gName = groups.find((g) => g.id === e.groupId)?.name ?? 'Group';
      byGroup.set(gName, (byGroup.get(gName) ?? 0) + e.totalAmountMinor / 100);

      for (const p of e.payers) {
        const uName = users.find((u) => u.id === p.userId)?.name.split(' ')[0] ?? 'Member';
        byPerson.set(uName, (byPerson.get(uName) ?? 0) + p.paidAmountMinor / 100);
      }
    }

    return {
      totalMoneyPaid,
      totalMoneyReceived,
      myTotalShare,
      monthlyData: [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v),
      categoryData: [...byCategory.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      groupData: [...byGroup.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      contributionData: [...byPerson.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    };
  }, [expenses, settlements, groups, users, currentUserId]);

  const fmtTooltip = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Real-time spending trends, group comparisons, category breakdowns, and contributions."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Your Total Expense Share</p>
          <MoneyText paise={stats.myTotalShare} className="mt-1 block text-2xl font-extrabold text-slate-900" />
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Total Money Paid</p>
          <MoneyText paise={stats.totalMoneyPaid} className="mt-1 block text-2xl font-extrabold text-emerald-600" />
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-500">Total Money Received</p>
          <MoneyText paise={stats.totalMoneyReceived} className="mt-1 block text-2xl font-extrabold text-sky-600" />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold text-slate-900">Monthly Spending Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${v}`} />
                <Tooltip formatter={fmtTooltip} contentStyle={{ borderRadius: 12 }} />
                <Legend />
                <Area type="monotone" dataKey="total" name="Group Total" stroke="#059669" fill="#D1FAE5" strokeWidth={2.5} />
                <Area type="monotone" dataKey="myShare" name="My Share" stroke="#0284C7" fill="#E0F2FE" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-slate-900">Category-Wise Spending</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.categoryData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3}>
                  {stats.categoryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={fmtTooltip} contentStyle={{ borderRadius: 12 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-slate-900">Group-Wise Spending</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.groupData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v: number) => `₹${v}`} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip formatter={fmtTooltip} contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="value" name="Total Spend" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-slate-900">Individual Contributions (Paid)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.contributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${v}`} />
                <Tooltip formatter={fmtTooltip} contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="value" name="Paid" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
