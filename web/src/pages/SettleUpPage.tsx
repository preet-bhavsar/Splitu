import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, QrCode, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  MoneyText,
  PageHeader,
  Select,
} from '@/components/ui';
import { UpiModal } from '@/components/features/UpiModal';
import { useAppStore } from '@/store/useAppStore';
import { computeDetailedBalances, formatINR, parseRupeesToPaise, simplifyDebts } from '@/core/money';
import { formatDateShort } from '@/lib/utils';
import type { SettlementMethod } from '@/types/models';

export function SettleUpPage() {
  const {
    groups,
    users,
    expenses,
    settlements,
    currentUserId,
    recordSettlement,
    confirmSettlement,
    rejectSettlement,
    cancelSettlement,
    pushToast,
  } = useAppStore();

  const [selectedGroupId, setSelectedGroupId] = useState(groups[0]?.id ?? '');
  const [fromUserId, setFromUserId] = useState(currentUserId);
  const [toUserId, setToUserId] = useState(users.find((u) => u.id !== currentUserId)?.id ?? '');
  const [amountText, setAmountText] = useState('');
  const [method, setMethod] = useState<SettlementMethod>('upi');
  const [note, setNote] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [upiModal, setUpiModal] = useState<{
    groupId: string;
    fromUserId: string;
    toUserId: string;
    toName: string;
    toColor?: string;
    toVpa?: string;
    amount: number;
    note?: string;
  } | null>(null);

  const getUser = (id: string) => users.find((u) => u.id === id);

  const suggestions = useMemo(() => {
    const out: Array<{ groupId: string; groupName: string; from: string; to: string; amount: number }> = [];
    for (const g of groups) {
      const gExp = expenses.filter((e) => e.groupId === g.id && !e.deletedAt);
      const gSet = settlements.filter((s) => s.groupId === g.id);
      const detailed = computeDetailedBalances(gExp, gSet);
      const nets = new Map([...detailed.entries()].map(([id, b]) => [id, b.netMinor]));
      for (const edge of simplifyDebts(nets)) {
        out.push({ groupId: g.id, groupName: g.name, from: edge.fromUserId, to: edge.toUserId, amount: edge.amountMinor });
      }
    }
    return out;
  }, [groups, expenses, settlements]);

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId) return;
    if (fromUserId === toUserId) {
      pushToast('Payer and recipient must be different people.', 'error');
      return;
    }
    const amountMinor = parseRupeesToPaise(amountText);
    if (!amountMinor || amountMinor <= 0) {
      pushToast('Enter a valid amount greater than zero.', 'error');
      return;
    }

    if (method === 'upi' && fromUserId === currentUserId) {
      const recipient = getUser(toUserId);
      setUpiModal({
        groupId: selectedGroupId,
        fromUserId,
        toUserId,
        toName: recipient?.name ?? 'Member',
        toColor: recipient?.avatarColor,
        toVpa: recipient?.upiId,
        amount: amountMinor,
        note: note.trim() || undefined,
      });
      return;
    }

    recordSettlement({
      groupId: selectedGroupId,
      fromUserId,
      toUserId,
      amountMinor,
      method,
      note: note.trim() || undefined,
    });
    setAmountText('');
    setNote('');
  };

  return (
    <div>
      <PageHeader
        title="Settle Up"
        subtitle="Smart Settlement reduces unnecessary transfers. Record full or partial repayments safely."
      />

      {/* Smart Settlement Suggestions */}
      <div className="mb-8">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles size={17} className="text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Optimized Payment Suggestions</h2>
        </div>

        {suggestions.length === 0 ? (
          <EmptyState title="Everything is settled!" description="No payments are needed across any of your groups." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {suggestions.map((sg) => {
              const from = getUser(sg.from);
              const to = getUser(sg.to);
              return (
                <Card key={`${sg.groupId}-${sg.from}-${sg.to}`} className="flex flex-col justify-between gap-3">
                  <div>
                    <Badge tone="emerald">{sg.groupName}</Badge>
                    <div className="mt-3 flex items-center gap-2.5 text-sm font-bold text-slate-900">
                      <Avatar name={from?.name ?? 'M'} color={from?.avatarColor} size="sm" />
                      <span>{sg.from === currentUserId ? 'You' : from?.name}</span>
                      <ArrowRight size={15} className="text-slate-400" />
                      <Avatar name={to?.name ?? 'M'} color={to?.avatarColor} size="sm" />
                      <span>{sg.to === currentUserId ? 'You' : to?.name}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <MoneyText paise={sg.amount} className="text-lg font-extrabold text-slate-900" />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setUpiModal({
                            groupId: sg.groupId,
                            fromUserId: sg.from,
                            toUserId: sg.to,
                            toName: to?.name ?? 'Member',
                            toColor: to?.avatarColor,
                            toVpa: to?.upiId,
                            amount: sg.amount,
                            note: `Splitu ${sg.groupName}`,
                          })
                        }
                      >
                        <QrCode size={14} /> UPI QR
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          recordSettlement({
                            groupId: sg.groupId,
                            fromUserId: sg.from,
                            toUserId: sg.to,
                            amountMinor: sg.amount,
                            method: 'cash',
                            note: 'Settled from Smart Suggestion',
                          })
                        }
                      >
                        <Check size={14} /> Mark Settled
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual / Partial Settlement Form */}
      <Card className="mb-8 p-6">
        <h2 className="mb-1 text-base font-bold text-slate-900">Record Full or Partial Settlement</h2>
        <p className="mb-4 text-xs text-slate-500">
          Payments recorded by the sender stay pending until the recipient confirms receipt.
        </p>
        <form onSubmit={handleRecord} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Group">
            <Select value={selectedGroupId} onChange={(e) => setSelectedGroupId(e.target.value)}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Paid by">
            <Select value={fromUserId} onChange={(e) => setFromUserId(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} {u.id === currentUserId ? '(You)' : ''}</option>
              ))}
            </Select>
          </Field>
          <Field label="Paid to">
            <Select value={toUserId} onChange={(e) => setToUserId(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} {u.id === currentUserId ? '(You)' : ''}</option>
              ))}
            </Select>
          </Field>
          <Field label="Amount (₹)">
            <Input
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder="e.g. 500.00"
              inputMode="decimal"
            />
          </Field>
          <Field label="Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value as SettlementMethod)}>
              <option value="upi">UPI (Link / QR)</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank Transfer</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Note (optional)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Partial settlement" />
          </Field>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <Button type="submit" size="lg">
              {method === 'upi' && fromUserId === currentUserId ? 'Generate UPI Request' : 'Record Settlement'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Settlement History */}
      <h2 className="mb-3 text-base font-bold text-slate-900">Settlement History</h2>
      {settlements.length === 0 ? (
        <EmptyState title="No settlements yet" description="Recorded repayments will appear here." />
      ) : (
        <Card className="divide-y divide-slate-100 p-0">
          {settlements.map((st) => {
            const group = groups.find((g) => g.id === st.groupId);
            const from = getUser(st.fromUserId);
            const to = getUser(st.toUserId);
            const tone =
              st.status === 'confirmed'
                ? 'emerald'
                : st.status === 'pending'
                  ? 'amber'
                  : 'rose';
            return (
              <div key={st.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      {from?.name ?? 'Member'} → {to?.name ?? 'Member'}
                    </p>
                    <Badge tone={tone}>{st.status}</Badge>
                    <Badge tone="neutral">{st.method.toUpperCase()}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {group?.name ?? 'Group'} · {formatDateShort(st.paidAt)}
                    {st.upiUtr ? ` · UTR ${st.upiUtr}` : ''}
                    {st.note ? ` · ${st.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <MoneyText paise={st.amountMinor} className="mr-2 text-sm text-slate-900" />
                  {st.status === 'pending' && st.toUserId === currentUserId ? (
                    <>
                      <Button size="sm" onClick={() => confirmSettlement(st.id)}>
                        <Check size={14} /> Confirm
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => rejectSettlement(st.id)}>
                        <X size={14} />
                      </Button>
                    </>
                  ) : null}
                  {st.status !== 'cancelled' ? (
                    <Button size="sm" variant="ghost" title="Cancel with audit log" onClick={() => setCancelId(st.id)}>
                      <RotateCcw size={14} />
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(cancelId)}
        onClose={() => setCancelId(null)}
        onConfirm={() => {
          if (cancelId) cancelSettlement(cancelId);
        }}
        title="Cancel this settlement?"
        description="The record stays in the audit log marked as cancelled, and member balances will recalculate immediately."
        confirmLabel="Cancel Settlement"
        danger
      />

      {upiModal ? (
        <UpiModal
          open={Boolean(upiModal)}
          onClose={() => setUpiModal(null)}
          groupId={upiModal.groupId}
          fromUserId={upiModal.fromUserId}
          toUserId={upiModal.toUserId}
          toUserName={upiModal.toName}
          toUserColor={upiModal.toColor}
          defaultVpa={upiModal.toVpa}
          amountMinor={upiModal.amount}
          note={upiModal.note}
        />
      ) : null}
    </div>
  );
}
