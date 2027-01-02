import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Scale } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, MoneyText, PageHeader } from '@/components/ui';
import { UpiModal } from '@/components/features/UpiModal';
import { useAppStore } from '@/store/useAppStore';
import { computeDetailedBalances, formatINR, simplifyDebts } from '@/core/money';

export function BalancesPage() {
  const { groups, users, expenses, settlements, currentUserId, sendPaymentReminder } = useAppStore();
  const [upiModal, setUpiModal] = useState<{
    groupId: string;
    groupName: string;
    toUserId: string;
    toName: string;
    toColor?: string;
    toVpa?: string;
    amount: number;
  } | null>(null);

  const getUser = (id: string) => users.find((u) => u.id === id);

  const computed = useMemo(() => {
    let totalOwedToMe = 0;
    let totalIOwe = 0;
    const perPerson = new Map<string, number>();

    const perGroup = groups.map((g) => {
      const gExp = expenses.filter((e) => e.groupId === g.id && !e.deletedAt);
      const gSet = settlements.filter((s) => s.groupId === g.id);
      const detailed = computeDetailedBalances(gExp, gSet);
      const nets = new Map([...detailed.entries()].map(([id, b]) => [id, b.netMinor]));
      const simplified = simplifyDebts(nets);
      const myNet = detailed.get(currentUserId)?.netMinor ?? 0;
      if (myNet > 0) totalOwedToMe += myNet;
      if (myNet < 0) totalIOwe += Math.abs(myNet);

      for (const edge of simplified) {
        if (edge.fromUserId === currentUserId) {
          perPerson.set(edge.toUserId, (perPerson.get(edge.toUserId) ?? 0) - edge.amountMinor);
        } else if (edge.toUserId === currentUserId) {
          perPerson.set(edge.fromUserId, (perPerson.get(edge.fromUserId) ?? 0) + edge.amountMinor);
        }
      }
      return { group: g, myNet, simplified, detailed };
    });

    return {
      totalOwedToMe,
      totalIOwe,
      overallNet: totalOwedToMe - totalIOwe,
      perGroup,
      perPerson: [...perPerson.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [groups, expenses, settlements, currentUserId]);

  return (
    <div>
      <PageHeader
        title="Balances"
        subtitle="Clear separation between expense allocations and confirmed settlements."
        action={
          <Link to="/settle">
            <Button>Go to Settle Up</Button>
          </Link>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase text-[#A1A1AA]">You are owed</p>
          <MoneyText paise={computed.totalOwedToMe} className="mt-1 block text-2xl font-extrabold text-[#22C55E]" />
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-[#A1A1AA]">You owe</p>
          <MoneyText paise={computed.totalIOwe} className="mt-1 block text-2xl font-extrabold text-[#F04438]" />
        </Card>
        <Card className="bg-gradient-to-br from-[#24160E] via-[#171719] to-[#171719] border-[#FF7A00]/40">
          <p className="text-xs font-semibold uppercase text-[#FFB366]">Overall Net Balance</p>
          <MoneyText paise={computed.overallNet} showSign className="mt-1 block text-2xl font-extrabold text-white" />
        </Card>
      </div>

      {/* Plain-English Per-Person Summary */}
      <div className="mb-8">
        <h2 className="mb-3 text-base font-bold text-white">Who Owes Whom (Across Groups)</h2>
        {computed.perPerson.length === 0 ? (
          <EmptyState
            icon={<Scale size={24} />}
            title="You are all settled up!"
            description="No pending balances with any friends right now."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {computed.perPerson.map(([uid, net]) => {
              const u = getUser(uid);
              return (
                <Card key={uid} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u?.name ?? 'Member'} color={u?.avatarColor} size="md" />
                    <div>
                      <p className="text-sm font-bold text-white">
                        {net > 0
                          ? `${u?.name ?? 'Friend'} owes you ${formatINR(net)}`
                          : net < 0
                            ? `You owe ${u?.name ?? 'Friend'} ${formatINR(Math.abs(net))}`
                            : `All settled up with ${u?.name ?? 'Friend'}`}
                      </p>
                      <p className="text-xs text-[#A1A1AA]">{u?.upiId || u?.email}</p>
                    </div>
                  </div>
                  {net > 0 ? (
                    <Badge tone="emerald">To receive</Badge>
                  ) : net < 0 ? (
                    <Badge tone="rose">To pay</Badge>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-Group Breakdown */}
      <h2 className="mb-3 text-base font-bold text-white">Group-Level Balances</h2>
      <div className="space-y-4">
        {computed.perGroup.map(({ group, myNet, simplified }) => (
          <Card key={group.id}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#303034] pb-3">
              <Link to={`/groups/${group.id}`} className="text-base font-extrabold text-white hover:text-[#FF7A00]">
                {group.name}
              </Link>
              <div className="flex items-center gap-2">
                <MoneyText paise={myNet} colored showSign className="text-sm" />
                <span className="text-xs text-[#A1A1AA]">
                  {myNet === 0 ? 'settled' : myNet > 0 ? 'owed to you' : 'you owe'}
                </span>
              </div>
            </div>

            {simplified.length === 0 ? (
              <p className="pt-3 text-sm text-[#FF9933] font-medium">You are all settled up in this group.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {simplified.map((edge) => {
                  const from = getUser(edge.fromUserId);
                  const to = getUser(edge.toUserId);
                  const iOwe = edge.fromUserId === currentUserId;
                  const owedToMe = edge.toUserId === currentUserId;
                  return (
                    <div
                      key={`${edge.fromUserId}-${edge.toUserId}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#222225] px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-white">
                        {iOwe ? 'You owe' : `${from?.name ?? 'Member'} owes`}{' '}
                        {owedToMe ? 'you' : (to?.name ?? 'Member')}{' '}
                        <MoneyText paise={edge.amountMinor} colored={iOwe || owedToMe} className="ml-1" />
                      </span>
                      <div className="flex gap-2">
                        {iOwe ? (
                          <Button
                            size="sm"
                            onClick={() =>
                              setUpiModal({
                                groupId: group.id,
                                groupName: group.name,
                                toUserId: edge.toUserId,
                                toName: to?.name ?? 'Member',
                                toColor: to?.avatarColor,
                                toVpa: to?.upiId,
                                amount: edge.amountMinor,
                              })
                            }
                          >
                            Pay via UPI
                          </Button>
                        ) : null}
                        {owedToMe ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => sendPaymentReminder(group.id, edge.fromUserId, edge.amountMinor)}
                          >
                            <Bell size={13} /> Remind
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        ))}
      </div>

      {upiModal ? (
        <UpiModal
          open={Boolean(upiModal)}
          onClose={() => setUpiModal(null)}
          groupId={upiModal.groupId}
          fromUserId={currentUserId}
          toUserId={upiModal.toUserId}
          toUserName={upiModal.toName}
          toUserColor={upiModal.toColor}
          defaultVpa={upiModal.toVpa}
          amountMinor={upiModal.amount}
          note={`Paymigo ${upiModal.groupName}`}
        />
      ) : null}
    </div>
  );
}
