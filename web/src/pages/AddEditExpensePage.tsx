import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, FileImage, Trash2, Upload } from 'lucide-react';
import { Avatar, Button, Card, Field, Input, MoneyText, PageHeader, Select, Textarea } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { isFirebaseConfigured } from '@/lib/firebase';
import { uploadReceiptToStorage } from '@/services/firestoreService';
import {
  formatINR,
  paiseToPlainDecimal,
  parsePercentageToBps,
  parseRupeesToPaise,
  splitByPercentage,
  splitByShares,
  splitEqual,
  splitExact,
} from '@/core/money';
import { todayIso } from '@/lib/utils';
import type { ExpenseCategory, ExpenseReceipt, SplitType } from '@/types/models';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Stay & Rent',
  'Bills & Utilities',
  'Entertainment',
  'Shopping',
  'Flights & Trips',
  'Health',
  'Other',
];

interface DraftRow {
  userId: string;
  isIncluded: boolean;
  exactText: string;
  pctText: string;
  sharesText: string;
}

export function AddEditExpensePage() {
  const { expenseId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const { groups, users, expenses, currentUserId, addExpense, updateExpense, pushToast } = useAppStore();
  const existing = expenseId ? expenses.find((e) => e.id === expenseId) : undefined;
  const isEditing = Boolean(existing);

  const initialGroupId = existing?.groupId ?? searchParams.get('groupId') ?? groups[0]?.id ?? '';
  const [groupId, setGroupId] = useState(initialGroupId);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [amountText, setAmountText] = useState(
    existing ? paiseToPlainDecimal(existing.totalAmountMinor) : '',
  );
  const [category, setCategory] = useState<ExpenseCategory>(existing?.category ?? 'Food & Dining');
  const [paidByUserId, setPaidByUserId] = useState(existing?.payers[0]?.userId ?? currentUserId);
  const [expenseDate, setExpenseDate] = useState(existing?.expenseDate ?? todayIso());
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [splitType, setSplitType] = useState<SplitType>(existing?.splitType ?? 'equal');
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [receipt, setReceipt] = useState<Omit<ExpenseReceipt, 'id' | 'expenseId' | 'uploadedBy' | 'createdAt'> | null>(
    existing?.receipt
      ? {
          fileName: existing.receipt.fileName,
          mimeType: existing.receipt.mimeType,
          sizeBytes: existing.receipt.sizeBytes,
          dataUrl: existing.receipt.dataUrl,
        }
      : null,
  );

  const group = groups.find((g) => g.id === groupId);
  const activeMembers = useMemo(
    () => (group?.members ?? []).filter((m) => !m.removedAt),
    [group],
  );

  // Sync participant rows when group changes (or hydrate when editing)
  useEffect(() => {
    if (!group) return;
    if (existing && existing.groupId === group.id) {
      const ids = [...new Set([...activeMembers.map((m) => m.userId), ...existing.splits.map((s) => s.userId)])];
      setRows(
        ids.map((uid) => {
          const s = existing.splits.find((x) => x.userId === uid);
          return {
            userId: uid,
            isIncluded: s ? s.isIncluded : false,
            exactText: s ? paiseToPlainDecimal(s.owedAmountMinor) : '',
            pctText: s?.percentageBps != null ? String(s.percentageBps / 100) : '',
            sharesText: s?.shares ?? '1',
          };
        }),
      );
      return;
    }

    const eqPct = activeMembers.length > 0 ? (100 / activeMembers.length).toFixed(2).replace(/\.00$/, '') : '0';
    setRows(
      activeMembers.map((m) => ({
        userId: m.userId,
        isIncluded: true,
        exactText: '',
        pctText: eqPct,
        sharesText: '1',
      })),
    );
    if (!activeMembers.some((m) => m.userId === paidByUserId) && activeMembers[0]) {
      setPaidByUserId(activeMembers[0].userId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, existing?.id]);

  const totalMinor = useMemo(() => parseRupeesToPaise(amountText) ?? 0, [amountText]);

  // Live exact calculation preview
  const splitPreview = useMemo(() => {
    if (totalMinor <= 0 || rows.length === 0) return null;
    if (splitType === 'equal') {
      return splitEqual(totalMinor, rows.map((r) => ({ userId: r.userId, isIncluded: r.isIncluded })));
    }
    if (splitType === 'exact') {
      return splitExact(
        totalMinor,
        rows.map((r) => ({
          userId: r.userId,
          isIncluded: r.isIncluded,
          amountMinor: parseRupeesToPaise(r.exactText || '0') ?? -1,
        })),
      );
    }
    if (splitType === 'percentage') {
      return splitByPercentage(
        totalMinor,
        rows.map((r) => ({
          userId: r.userId,
          isIncluded: r.isIncluded,
          percentageBps: parsePercentageToBps(r.pctText || '0') ?? -1,
        })),
      );
    }
    return splitByShares(
      totalMinor,
      rows.map((r) => ({
        userId: r.userId,
        isIncluded: r.isIncluded,
        shares: r.sharesText,
      })),
    );
  }, [totalMinor, splitType, rows]);

  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? 'Member';
  const userColor = (id: string) => users.find((u) => u.id === id)?.avatarColor ?? '#059669';

  const updateRow = (userId: string, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((r) => (r.userId === userId ? { ...r, ...patch } : r)));
  };

  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      pushToast('Receipt must be smaller than 5 MB', 'error');
      return;
    }

    if (isFirebaseConfigured && groupId) {
      setUploadingReceipt(true);
      try {
        const uploaded = await uploadReceiptToStorage(groupId, existing?.id ?? 'new', file);
        setReceipt({
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          dataUrl: uploaded.downloadUrl,
        });
        pushToast('Receipt uploaded to Firebase Storage');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Receipt upload failed', 'error');
      } finally {
        setUploadingReceipt(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setReceipt({
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        dataUrl: String(reader.result),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) {
      pushToast('Create a group first before adding an expense.', 'error');
      return;
    }
    if (title.trim().length < 2) {
      pushToast('Enter a valid expense title.', 'error');
      return;
    }
    if (totalMinor <= 0) {
      pushToast('Enter an amount greater than zero.', 'error');
      return;
    }
    if (!splitPreview || !splitPreview.ok) {
      pushToast(splitPreview?.error ?? 'Check split amounts.', 'error');
      return;
    }

    const payload = {
      groupId,
      title,
      totalAmountMinor: totalMinor,
      category,
      splitType,
      payers: [{ userId: paidByUserId, paidAmountMinor: totalMinor }],
      splits: splitPreview.splits,
      expenseDate,
      notes,
      receipt,
    };

    if (isEditing && existing) {
      updateExpense(existing.id, payload);
      navigate(`/expenses/${existing.id}`);
    } else {
      const created = addExpense(payload);
      navigate(`/expenses/${created.id}`);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={isEditing && existing ? `/expenses/${existing.id}` : groupId ? `/groups/${groupId}` : '/dashboard'}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Back
      </Link>

      <PageHeader
        title={isEditing ? 'Edit Expense' : 'Add Expense'}
        subtitle="All values are calculated strictly in integer paise with exact rounding."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Expense title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Dinner at Thalassa"
                required
              />
            </Field>
          </div>
          <Field label="Total amount (₹)">
            <Input
              type="text"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder="0.00"
              className="text-lg font-extrabold tabular-nums"
              required
            />
          </Field>
          <Field label="Group">
            <Select value={groupId} onChange={(e) => setGroupId(e.target.value)} disabled={isEditing}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Paid by">
            <Select value={paidByUserId} onChange={(e) => setPaidByUserId(e.target.value)}>
              {rows.map((r) => (
                <option key={r.userId} value={r.userId}>
                  {userName(r.userId)} {r.userId === currentUserId ? '(You)' : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Expense date">
            <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </Field>
        </Card>

        {/* Split Mode Editor */}
        <Card className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">Split Method</h2>
              <p className="text-xs text-slate-500">Live preview updates automatically as you type.</p>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  ['equal', 'Equal'],
                  ['exact', 'Unequal (₹)'],
                  ['percentage', 'Percentage (%)'],
                  ['shares', 'Shares'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSplitType(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    splitType === key
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {rows.map((r) => {
              const allocated = splitPreview?.ok
                ? splitPreview.splits.find((s) => s.userId === r.userId)?.owedAmountMinor ?? 0
                : 0;
              return (
                <div key={r.userId} className="flex items-center justify-between gap-3 py-3">
                  <label className="flex min-w-0 flex-1 items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={r.isIncluded}
                      onChange={(e) => updateRow(r.userId, { isIncluded: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <Avatar name={userName(r.userId)} color={userColor(r.userId)} size="sm" />
                    <span className={`truncate text-sm font-semibold ${r.isIncluded ? 'text-slate-900' : 'text-slate-400'}`}>
                      {userName(r.userId)} {r.userId === currentUserId ? '(You)' : ''}
                    </span>
                  </label>

                  <div className="flex items-center gap-3">
                    {splitType === 'exact' ? (
                      <Input
                        value={r.exactText}
                        onChange={(e) => updateRow(r.userId, { exactText: e.target.value })}
                        disabled={!r.isIncluded}
                        placeholder="0.00"
                        className="h-9 w-28 text-right tabular-nums"
                      />
                    ) : splitType === 'percentage' ? (
                      <div className="relative">
                        <Input
                          value={r.pctText}
                          onChange={(e) => updateRow(r.userId, { pctText: e.target.value })}
                          disabled={!r.isIncluded}
                          placeholder="0"
                          className="h-9 w-24 pr-7 text-right tabular-nums"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
                      </div>
                    ) : splitType === 'shares' ? (
                      <Input
                        value={r.sharesText}
                        onChange={(e) => updateRow(r.userId, { sharesText: e.target.value })}
                        disabled={!r.isIncluded}
                        placeholder="1"
                        className="h-9 w-20 text-right tabular-nums"
                      />
                    ) : null}

                    <div className="w-24 text-right">
                      <MoneyText
                        paise={r.isIncluded ? allocated : 0}
                        className={`text-sm ${r.isIncluded ? 'text-slate-900' : 'text-slate-400'}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Validation Bar */}
          {totalMinor > 0 ? (
            splitPreview?.ok ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={15} /> Split matches bill total exactly
                </span>
                <span className="tabular-nums">{formatINR(totalMinor)} / {formatINR(totalMinor)}</span>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                <span className="flex items-center gap-1.5">
                  <AlertCircle size={15} /> {splitPreview?.error ?? 'Check split inputs'}
                </span>
                <span className="tabular-nums">
                  {splitPreview?.deltaMinor !== undefined
                    ? `${splitPreview.deltaMinor > 0 ? 'Remaining' : 'Over'}: ${formatINR(Math.abs(splitPreview.deltaMinor))}`
                    : splitPreview?.deltaBps !== undefined
                      ? `${(Math.abs(splitPreview.deltaBps) / 100).toFixed(2)}% ${splitPreview.deltaBps > 0 ? 'left' : 'over'}`
                      : ''}
                </span>
              </div>
            )
          ) : null}
        </Card>

        {/* Notes & Receipt */}
        <Card className="space-y-4">
          <Field label="Notes (optional)">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Booking ID, restaurant note, or extra details…"
            />
          </Field>

          <Field label="Receipt upload (optional)" hint="JPEG, PNG, WebP, or PDF up to 5 MB.">
            {receipt ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileImage size={20} className="text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{receipt.fileName}</p>
                    <p className="text-xs text-slate-500">{(receipt.sizeBytes / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-sm font-semibold text-slate-600 transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 hover:text-emerald-700">
                <Upload size={18} />
                {uploadingReceipt ? 'Uploading receipt…' : 'Click to upload receipt'}
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" disabled={uploadingReceipt} onChange={(e) => void handleReceiptChange(e)} />
              </label>
            )}
          </Field>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={totalMinor <= 0 || !splitPreview?.ok}>
            {isEditing ? 'Save Changes' : 'Save Expense'}
          </Button>
        </div>
      </form>
    </div>
  );
}
