import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Trash2 } from 'lucide-react';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, MoneyText, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { formatBps } from '@/core/money';
import { formatDateShort } from '@/lib/utils';

export function ExpenseDetailPage() {
  const { expenseId = '' } = useParams();
  const navigate = useNavigate();
  const { expenses, groups, users, deleteExpense } = useAppStore();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const expense = expenses.find((e) => e.id === expenseId && !e.deletedAt);
  if (!expense) {
    return (
      <EmptyState
        title="Expense not found"
        description="This expense may have been deleted."
        action={<Button onClick={() => navigate('/history')}>Back to History</Button>}
      />
    );
  }

  const group = groups.find((g) => g.id === expense.groupId);
  const getUser = (id: string) => users.find((u) => u.id === id);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={group ? `/groups/${group.id}` : '/history'}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Back to {group?.name ?? 'History'}
      </Link>

      <PageHeader
        title={expense.title}
        subtitle={`${group?.name ?? 'Group'} · ${formatDateShort(expense.expenseDate)} · Version ${expense.version}`}
        action={
          <>
            <Button variant="outline" onClick={() => navigate(`/expenses/${expense.id}/edit`)}>
              <Edit3 size={15} /> Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} /> Delete
            </Button>
          </>
        }
      />

      <Card className="mb-6 bg-emerald-600 text-white border-emerald-600">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-white/20 text-white">{expense.category}</Badge>
          <Badge className="bg-white/20 text-white capitalize">{expense.splitType} split</Badge>
        </div>
        <MoneyText paise={expense.totalAmountMinor} className="mt-3 block text-4xl font-extrabold text-white" />
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">Paid By</h2>
          <div className="space-y-3">
            {expense.payers.map((p) => {
              const u = getUser(p.userId);
              return (
                <div key={p.userId} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={u?.name ?? 'Member'} color={u?.avatarColor} size="sm" />
                    <span className="text-sm font-semibold text-slate-900">{u?.name ?? 'Member'}</span>
                  </div>
                  <MoneyText paise={p.paidAmountMinor} className="text-sm text-emerald-700" />
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">Individual Allocations</h2>
          <div className="space-y-3">
            {expense.splits.map((s) => {
              const u = getUser(s.userId);
              return (
                <div key={s.userId} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={u?.name ?? 'Member'} color={u?.avatarColor} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{u?.name ?? 'Member'}</p>
                      {s.percentageBps != null ? (
                        <p className="text-xs text-slate-500">{formatBps(s.percentageBps)}</p>
                      ) : s.shares ? (
                        <p className="text-xs text-slate-500">{s.shares} share(s)</p>
                      ) : null}
                    </div>
                  </div>
                  <MoneyText paise={s.owedAmountMinor} className="text-sm text-slate-900" />
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {expense.notes ? (
        <Card className="mt-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Notes</h2>
          <p className="text-sm text-slate-700 leading-relaxed">{expense.notes}</p>
        </Card>
      ) : null}

      {expense.receipt ? (
        <Card className="mt-6">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Receipt Attachment</h2>
          {expense.receipt.mimeType.startsWith('image/') ? (
            <img
              src={expense.receipt.dataUrl}
              alt={expense.receipt.fileName}
              className="max-h-96 rounded-xl border border-slate-200 object-contain"
            />
          ) : (
            <a
              href={expense.receipt.dataUrl}
              download={expense.receipt.fileName}
              className="text-sm font-semibold text-emerald-600 hover:underline"
            >
              Download {expense.receipt.fileName}
            </a>
          )}
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          deleteExpense(expense.id);
          navigate(group ? `/groups/${group.id}` : '/history');
        }}
        title="Delete this expense?"
        description="Deleting this expense recalculates all member balances immediately and records an audit entry."
        confirmLabel="Delete Expense"
        danger
      />
    </div>
  );
}
