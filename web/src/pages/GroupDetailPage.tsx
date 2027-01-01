import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Link2,
  Plus,
  Receipt,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  MoneyText,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { UpiModal } from '@/components/features/UpiModal';
import { GroupInvitesPanel } from '@/components/features/GroupInvitesPanel';
import { useAppStore } from '@/store/useAppStore';
import { computeDetailedBalances, computePairwiseDebts, formatINR, simplifyDebts } from '@/core/money';
import { formatDateShort } from '@/lib/utils';
import type { GroupCategory } from '@/types/models';

export function GroupDetailPage() {
  const { groupId = '' } = useParams();
  const navigate = useNavigate();
  const {
    groups,
    users,
    expenses,
    settlements,
    invitations,
    currentUserId,
    updateGroup,
    addMemberByName,
    removeMemberFromGroup,
  } = useAppStore();

  const group = groups.find((g) => g.id === groupId);
  const [tab, setTab] = useState<'balances' | 'expenses' | 'members' | 'invites'>('balances');
  const invitesRef = useRef<HTMLDivElement | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(group?.name ?? '');
  const [editDesc, setEditDesc] = useState(group?.description ?? '');
  const [editCat, setEditCat] = useState<GroupCategory>(group?.category ?? 'Friends');

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberUpi, setNewMemberUpi] = useState('');
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);
  const [upiTarget, setUpiTarget] = useState<{ userId: string; name: string; color?: string; upiId?: string; amount: number } | null>(null);

  const groupExpenses = useMemo(
    () => expenses.filter((e) => e.groupId === groupId && !e.deletedAt),
    [expenses, groupId],
  );
  const groupSettlements = useMemo(
    () => settlements.filter((s) => s.groupId === groupId),
    [settlements, groupId],
  );
  const groupInvites = useMemo(
    () => invitations.filter((i) => i.groupId === groupId),
    [invitations, groupId],
  );

  const detailed = useMemo(
    () => computeDetailedBalances(groupExpenses, groupSettlements),
    [groupExpenses, groupSettlements],
  );

  const edges = useMemo(() => {
    if (!group) return [];
    if (group.simplifyDebts) {
      const nets = new Map([...detailed.entries()].map(([id, b]) => [id, b.netMinor]));
      return simplifyDebts(nets);
    }
    return computePairwiseDebts(groupExpenses, groupSettlements);
  }, [group, detailed, groupExpenses, groupSettlements]);

  if (!group) {
    return (
      <EmptyState
        title="Group not found"
        description="This group may have been removed."
        action={<Button onClick={() => navigate('/groups')}>Back to Groups</Button>}
      />
    );
  }

  const getUser = (id: string) => users.find((u) => u.id === id);
  const myNet = detailed.get(currentUserId)?.netMinor ?? 0;
  const totalSpend = groupExpenses.reduce((s, e) => s + e.totalAmountMinor, 0);

  const handleSaveEdit = () => {
    if (editName.trim().length < 2) return;
    updateGroup(group.id, { name: editName.trim(), description: editDesc.trim() || undefined, category: editCat });
    setEditOpen(false);
  };

  const handleAddMember = () => {
    if (newMemberName.trim().length < 2) return;
    addMemberByName(group.id, newMemberName, newMemberEmail, newMemberUpi);
    setNewMemberName('');
    setNewMemberEmail('');
    setNewMemberUpi('');
    setAddMemberOpen(false);
  };

  const openInvites = () => {
    setTab('invites');
    setTimeout(() => invitesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  return (
    <div>
      <Link to="/groups" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft size={16} /> Back to Groups
      </Link>

      <PageHeader
        title={group.name}
        subtitle={`${group.category} · ${group.members.filter((m) => !m.removedAt).length} active members · Total spend ${formatINR(totalSpend)}`}
        action={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setEditName(group.name);
                setEditDesc(group.description ?? '');
                setEditCat(group.category);
                setEditOpen(true);
              }}
            >
              <Edit3 size={15} /> Edit Group
            </Button>
            <Button onClick={() => navigate(`/expenses/new?groupId=${group.id}`)}>
              <Plus size={16} /> Add Expense
            </Button>
          </>
        }
      />

      {/* Group Summary Hero */}
      <Card className="mb-6 flex flex-col justify-between gap-4 bg-emerald-600 text-white border-emerald-600 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">Your net position</p>
          <MoneyText paise={myNet} showSign className="mt-1 block text-3xl font-extrabold text-white" />
          <p className="mt-1 text-xs text-emerald-100">
            {myNet > 0
              ? 'Friends owe you in this group'
              : myNet < 0
                ? 'You owe friends in this group'
                : 'You are all settled up in this group!'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={group.simplifyDebts}
              onChange={(e) => updateGroup(group.id, { simplifyDebts: e.target.checked })}
              className="h-4 w-4 rounded accent-white"
            />
            Smart Settlement
          </label>
          <Button
            variant="secondary"
            className="bg-white text-emerald-800 hover:bg-emerald-50"
            onClick={openInvites}
          >
            <Link2 size={15} /> Invite Link
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div ref={invitesRef} className="mb-5 flex gap-2 overflow-x-auto border-b border-slate-200 pb-3 scrollbar-thin">
        {(
          [
            ['balances', `Balances (${edges.length})`],
            ['expenses', `Expenses (${groupExpenses.length})`],
            ['members', `Members (${group.members.filter((m) => !m.removedAt).length})`],
            ['invites', `Invites (${groupInvites.filter((i) => i.status === 'active').length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === key
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Balances Tab */}
      {tab === 'balances' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              {group.simplifyDebts ? 'Smart Settlement Suggestions' : 'Direct Pairwise Balances'}
            </h2>
            {edges.length === 0 ? (
              <EmptyState title="All settled up!" description="No outstanding payments in this group." />
            ) : (
              edges.map((edge) => {
                const from = getUser(edge.fromUserId);
                const to = getUser(edge.toUserId);
                const iOwe = edge.fromUserId === currentUserId;
                return (
                  <Card key={`${edge.fromUserId}-${edge.toUserId}`} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={to?.name ?? 'Member'} color={to?.avatarColor} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {iOwe ? 'You' : (from?.name ?? 'Member')} owe{iOwe ? '' : 's'}{' '}
                          {edge.toUserId === currentUserId ? 'you' : (to?.name ?? 'Member')}
                        </p>
                        <MoneyText
                          paise={iOwe ? -edge.amountMinor : edge.amountMinor}
                          colored={iOwe || edge.toUserId === currentUserId}
                          className="text-sm"
                        />
                      </div>
                    </div>
                    {iOwe ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          setUpiTarget({
                            userId: edge.toUserId,
                            name: to?.name ?? 'Member',
                            color: to?.avatarColor,
                            upiId: to?.upiId,
                            amount: edge.amountMinor,
                          })
                        }
                      >
                        Pay UPI
                      </Button>
                    ) : null}
                  </Card>
                );
              })
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">Member Net Balances</h2>
            {group.members.map((m) => {
              const u = getUser(m.userId);
              const b = detailed.get(m.userId);
              return (
                <Card key={m.userId} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u?.name ?? 'Member'} color={u?.avatarColor} size="sm" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">
                          {u?.name ?? 'Member'} {m.userId === currentUserId ? '(You)' : ''}
                        </p>
                        {m.removedAt ? <Badge tone="neutral">Removed</Badge> : null}
                      </div>
                      <p className="text-xs text-slate-500">
                        Paid {formatINR(b?.paidMinor ?? 0, { compactWhole: true })} · Share{' '}
                        {formatINR(b?.owedMinor ?? 0, { compactWhole: true })}
                      </p>
                    </div>
                  </div>
                  <MoneyText paise={b?.netMinor ?? 0} colored showSign className="text-sm" />
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Expenses Tab */}
      {tab === 'expenses' ? (
        groupExpenses.length === 0 ? (
          <EmptyState
            icon={<Receipt size={24} />}
            title="No expenses yet"
            description="Add the first shared expense for this group."
            action={<Button onClick={() => navigate(`/expenses/new?groupId=${group.id}`)}>Add Expense</Button>}
          />
        ) : (
          <Card className="divide-y divide-slate-100 p-0">
            {groupExpenses.map((exp) => {
              const payerName =
                exp.payers.length === 1 ? (getUser(exp.payers[0].userId)?.name ?? 'Member') : `${exp.payers.length} payers`;
              return (
                <Link
                  key={exp.id}
                  to={`/expenses/${exp.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Receipt size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{exp.title}</p>
                      <p className="text-xs text-slate-500">
                        {exp.category} · Paid by {payerName} · <span className="capitalize">{exp.splitType}</span> · {formatDateShort(exp.expenseDate)}
                      </p>
                    </div>
                  </div>
                  <MoneyText paise={exp.totalAmountMinor} className="text-sm text-slate-900" />
                </Link>
              );
            })}
          </Card>
        )
      ) : null}

      {/* Members Tab */}
      {tab === 'members' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAddMemberOpen(true)}>
              <UserPlus size={16} /> Add Member
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.members.map((m) => {
              const u = getUser(m.userId);
              const isRemoved = Boolean(m.removedAt);
              return (
                <Card key={m.userId} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={u?.name ?? 'Member'} color={u?.avatarColor} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">{u?.name ?? 'Member'}</p>
                        <Badge tone={m.role === 'owner' ? 'emerald' : 'neutral'}>{m.role}</Badge>
                        {isRemoved ? <Badge tone="rose">Removed</Badge> : null}
                      </div>
                      <p className="truncate text-xs text-slate-500">{u?.upiId || u?.email}</p>
                    </div>
                  </div>
                  {!isRemoved && m.userId !== currentUserId ? (
                    <button
                      type="button"
                      title="Remove member (preserves history)"
                      onClick={() => setRemoveTarget({ userId: m.userId, name: u?.name ?? 'Member' })}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <UserMinus size={17} />
                    </button>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Invites Tab */}
      {tab === 'invites' ? <GroupInvitesPanel group={group} /> : null}

      {/* Modals */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Group Details">
        <div className="space-y-4">
          <Field label="Group Name">
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
          </Field>
          <Field label="Category">
            <Select value={editCat} onChange={(e) => setEditCat(e.target.value as GroupCategory)}>
              {(['Friends', 'Travel', 'Home', 'Office', 'Family', 'Other'] as const).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Description">
            <Textarea rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      <Modal open={addMemberOpen} onClose={() => setAddMemberOpen(false)} title="Add Group Member">
        <div className="space-y-4">
          <Field label="Full Name">
            <Input value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="e.g. Kabir Sharma" />
          </Field>
          <Field label="Email (optional)">
            <Input type="email" value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="kabir@example.com" />
          </Field>
          <Field label="UPI ID (optional)">
            <Input value={newMemberUpi} onChange={(e) => setNewMemberUpi(e.target.value)} placeholder="kabir@okicici" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>Cancel</Button>
            <Button onClick={handleAddMember}>Add Member</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) removeMemberFromGroup(group.id, removeTarget.userId);
        }}
        title={`Remove ${removeTarget?.name}?`}
        description="They will be removed from active members, while all past expenses, splits, and settlements remain intact for accurate financial history."
        confirmLabel="Remove Member"
        danger
      />

      {upiTarget ? (
        <UpiModal
          open={Boolean(upiTarget)}
          onClose={() => setUpiTarget(null)}
          groupId={group.id}
          fromUserId={currentUserId}
          toUserId={upiTarget.userId}
          toUserName={upiTarget.name}
          toUserColor={upiTarget.color}
          defaultVpa={upiTarget.upiId}
          amountMinor={upiTarget.amount}
          note={`Splitu ${group.name}`}
        />
      ) : null}
    </div>
  );
}
