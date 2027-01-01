import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, History as HistoryIcon, Receipt, Search, Users } from 'lucide-react';
import { Badge, Card, EmptyState, Input, MoneyText, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { formatDateShort } from '@/lib/utils';

export function HistoryPage() {
  const { expenses, activityLogs, groups, users } = useAppStore();
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'expenses' | 'audit'>('expenses');

  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? 'Member';
  const groupName = (id?: string) => (id ? (groups.find((g) => g.id === id)?.name ?? 'Group') : 'General');

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((e) => !e.deletedAt)
        .filter(
          (e) =>
            e.title.toLowerCase().includes(search.toLowerCase()) ||
            e.category.toLowerCase().includes(search.toLowerCase()) ||
            groupName(e.groupId).toLowerCase().includes(search.toLowerCase()),
        )
        .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, groups, search],
  );

  const filteredLogs = useMemo(
    () =>
      activityLogs.filter((l) => l.summary.toLowerCase().includes(search.toLowerCase())),
    [activityLogs, search],
  );

  return (
    <div>
      <PageHeader
        title="Transaction History"
        subtitle="Browse all shared expenses and the complete audit log of edits and settlements."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-xl bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setView('expenses')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              view === 'expenses' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Expenses ({filteredExpenses.length})
          </button>
          <button
            type="button"
            onClick={() => setView('audit')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              view === 'audit' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Audit Log ({filteredLogs.length})
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions…"
            className="pl-10"
          />
        </div>
      </div>

      {view === 'expenses' ? (
        filteredExpenses.length === 0 ? (
          <EmptyState icon={<HistoryIcon size={24} />} title="No matching expenses" description="Try adjusting your search query." />
        ) : (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Expense</th>
                    <th className="px-5 py-3">Group</th>
                    <th className="px-5 py-3">Paid By</th>
                    <th className="px-5 py-3">Split</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <Link to={`/expenses/${e.id}`} className="font-bold text-slate-900 hover:text-emerald-600">
                          {e.title}
                        </Link>
                        <p className="text-xs text-slate-500">{e.category}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{groupName(e.groupId)}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {e.payers.length === 1 ? userName(e.payers[0].userId) : `${e.payers.length} payers`}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone="neutral" className="capitalize">{e.splitType}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">{formatDateShort(e.expenseDate)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <MoneyText paise={e.totalAmountMinor} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        <Card className="divide-y divide-slate-100 p-0">
          {filteredLogs.map((log) => {
            const Icon =
              log.entityType === 'expense'
                ? Receipt
                : log.entityType === 'settlement'
                  ? ArrowLeftRight
                  : Users;
            return (
              <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{log.summary}</p>
                    <p className="text-xs text-slate-500">
                      {groupName(log.groupId)} · {formatDateShort(log.createdAt)} · <span className="capitalize">{log.action}</span>
                    </p>
                  </div>
                </div>
                {log.amountMinor ? <MoneyText paise={log.amountMinor} className="text-sm text-slate-700" /> : null}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
