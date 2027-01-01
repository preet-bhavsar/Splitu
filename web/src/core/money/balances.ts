import { allocateByWeights } from './splits.ts';
import type { Expense, Settlement } from '@/types/models';

export interface DebtEdge {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

export interface MemberBalanceSummary {
  userId: string;
  paidMinor: number;
  owedMinor: number;
  settlementsSentMinor: number;
  settlementsReceivedMinor: number;
  netMinor: number; // > 0 owed to user, < 0 user owes
}

function cmpId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function edgeKey(from: string, to: string): string {
  return `${from}\0${to}`;
}

export function computeDetailedBalances(
  expenses: Expense[],
  settlements: Settlement[],
): Map<string, MemberBalanceSummary> {
  const map = new Map<string, MemberBalanceSummary>();
  const ensure = (userId: string): MemberBalanceSummary => {
    let row = map.get(userId);
    if (!row) {
      row = {
        userId,
        paidMinor: 0,
        owedMinor: 0,
        settlementsSentMinor: 0,
        settlementsReceivedMinor: 0,
        netMinor: 0,
      };
      map.set(userId, row);
    }
    return row;
  };

  for (const exp of expenses) {
    if (exp.deletedAt) continue;
    for (const p of exp.payers) {
      const r = ensure(p.userId);
      r.paidMinor += p.paidAmountMinor;
      r.netMinor += p.paidAmountMinor;
    }
    for (const s of exp.splits) {
      const r = ensure(s.userId);
      r.owedMinor += s.owedAmountMinor;
      r.netMinor -= s.owedAmountMinor;
    }
  }

  for (const st of settlements) {
    if (st.status !== 'confirmed') continue;
    const from = ensure(st.fromUserId);
    const to = ensure(st.toUserId);
    from.settlementsSentMinor += st.amountMinor;
    from.netMinor += st.amountMinor;
    to.settlementsReceivedMinor += st.amountMinor;
    to.netMinor -= st.amountMinor;
  }

  return map;
}

/**
 * Min-cash-flow Smart Settlement algorithm.
 * Example: Rahul owes Preet ₹500 and Aman owes Rahul ₹500 -> Aman pays Preet ₹500 directly.
 */
export function simplifyDebts(netBalances: ReadonlyMap<string, number>): DebtEdge[] {
  const creditors: Array<{ userId: string; amount: number }> = [];
  const debtors: Array<{ userId: string; amount: number }> = [];

  for (const [userId, net] of netBalances.entries()) {
    if (net > 0) creditors.push({ userId, amount: net });
    else if (net < 0) debtors.push({ userId, amount: -net });
  }

  const totalCredit = creditors.reduce((a, c) => a + c.amount, 0);
  const totalDebit = debtors.reduce((a, d) => a + d.amount, 0);
  if (totalCredit !== totalDebit) {
    throw new Error(`Unbalanced ledger: credit (${totalCredit}) != debit (${totalDebit})`);
  }

  const edges: DebtEdge[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.amount - a.amount || cmpId(a.userId, b.userId));
    debtors.sort((a, b) => b.amount - a.amount || cmpId(a.userId, b.userId));

    const c = creditors[0];
    const d = debtors[0];
    const transfer = Math.min(c.amount, d.amount);
    if (transfer > 0) {
      edges.push({ fromUserId: d.userId, toUserId: c.userId, amountMinor: transfer });
    }
    c.amount -= transfer;
    d.amount -= transfer;
    if (c.amount === 0) creditors.shift();
    if (d.amount === 0) debtors.shift();
  }
  return edges;
}

export function computePairwiseDebts(expenses: Expense[], settlements: Settlement[]): DebtEdge[] {
  const bilateral = new Map<string, number>();

  const add = (from: string, to: string, amount: number) => {
    if (from === to || amount <= 0) return;
    const fwd = edgeKey(from, to);
    const rev = edgeKey(to, from);
    const revAmt = bilateral.get(rev) ?? 0;

    if (revAmt > amount) {
      bilateral.set(rev, revAmt - amount);
    } else if (revAmt > 0) {
      bilateral.delete(rev);
      const rem = amount - revAmt;
      if (rem > 0) bilateral.set(fwd, (bilateral.get(fwd) ?? 0) + rem);
    } else {
      bilateral.set(fwd, (bilateral.get(fwd) ?? 0) + amount);
    }
  };

  for (const exp of expenses) {
    if (exp.deletedAt) continue;
    const activePayers = exp.payers.filter((p) => p.paidAmountMinor > 0);
    if (activePayers.length === 0) continue;
    for (const s of exp.splits) {
      if (s.owedAmountMinor <= 0) continue;
      if (activePayers.length === 1) {
        add(s.userId, activePayers[0].userId, s.owedAmountMinor);
      } else {
        const allocated = allocateByWeights(
          s.owedAmountMinor,
          activePayers.map((p) => ({ userId: p.userId, weight: BigInt(p.paidAmountMinor) })),
        );
        for (const [payerId, portion] of allocated.entries()) {
          add(s.userId, payerId, portion);
        }
      }
    }
  }

  for (const st of settlements) {
    if (st.status !== 'confirmed') continue;
    add(st.toUserId, st.fromUserId, st.amountMinor);
  }

  return [...bilateral.entries()]
    .filter(([, amt]) => amt > 0)
    .map(([k, amountMinor]) => {
      const [fromUserId, toUserId] = k.split('\0');
      return { fromUserId, toUserId, amountMinor };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor || cmpId(a.fromUserId, b.fromUserId));
}
