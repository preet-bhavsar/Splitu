/**
 * Net balance aggregation, raw pairwise debt calculation, and min-cash-flow simplification.
 * Strictly operates in integer minor units per single currency.
 */
import { allocateByWeights } from './splits';

export interface LedgerExpense {
  totalAmountMinor: number;
  payers: Array<{ userId: string; paidAmountMinor: number }>;
  splits: Array<{ userId: string; owedAmountMinor: number }>;
}

export interface LedgerSettlement {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled';
}

export interface DebtEdge {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function edgeKey(fromUserId: string, toUserId: string): string {
  return `${fromUserId}\0${toUserId}`;
}

/**
 * Computes exact net balance per user:
 *   net = paid - owed + confirmed_settlements_sent - confirmed_settlements_received
 * Positive net means others owe the user; negative means the user owes others.
 */
export function computeNetBalances(
  expenses: LedgerExpense[],
  settlements: LedgerSettlement[],
): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (userId: string, delta: number) => {
    balances.set(userId, (balances.get(userId) ?? 0) + delta);
  };

  for (const exp of expenses) {
    for (const p of exp.payers) {
      add(p.userId, p.paidAmountMinor);
    }
    for (const s of exp.splits) {
      add(s.userId, -s.owedAmountMinor);
    }
  }

  for (const st of settlements) {
    if (st.status !== 'confirmed') continue;
    add(st.fromUserId, st.amountMinor);
    add(st.toUserId, -st.amountMinor);
  }

  return balances;
}

/**
 * Greedy min-cash-flow debt simplification.
 * Matches largest creditor with largest debtor deterministically (tie-break by userId ASC).
 * Guarantees:
 *   1. Exact net balance preservation for every user.
 *   2. At most N - 1 transfer edges.
 *   3. Zero self-transfers and zero negative edges.
 */
export function simplifyDebts(netBalances: ReadonlyMap<string, number>): DebtEdge[] {
  const creditors: Array<{ userId: string; amount: number }> = [];
  const debtors: Array<{ userId: string; amount: number }> = [];

  for (const [userId, net] of netBalances.entries()) {
    if (net > 0) creditors.push({ userId, amount: net });
    else if (net < 0) debtors.push({ userId, amount: -net });
  }

  const totalCredit = creditors.reduce((acc, c) => acc + c.amount, 0);
  const totalDebit = debtors.reduce((acc, d) => acc + d.amount, 0);
  if (totalCredit !== totalDebit) {
    throw new Error(`Unbalanced ledger: total credit (${totalCredit}) != total debit (${totalDebit})`);
  }

  const edges: DebtEdge[] = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.amount - a.amount || compareId(a.userId, b.userId));
    debtors.sort((a, b) => b.amount - a.amount || compareId(a.userId, b.userId));

    const creditor = creditors[0];
    const debtor = debtors[0];
    const transfer = Math.min(creditor.amount, debtor.amount);

    if (transfer > 0) {
      edges.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountMinor: transfer,
      });
    }

    creditor.amount -= transfer;
    debtor.amount -= transfer;

    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }

  return edges;
}

/**
 * Computes raw bilateral (pairwise) debts directly from each expense and confirmed settlement.
 * Multi-payer expenses allocate each debtor's obligation proportionally to payer shares
 * using largest-remainder integer math.
 */
export function computePairwiseDebts(
  expenses: LedgerExpense[],
  settlements: LedgerSettlement[],
): DebtEdge[] {
  const bilateral = new Map<string, number>();

  const addDebt = (fromUserId: string, toUserId: string, amount: number) => {
    if (fromUserId === toUserId || amount <= 0) return;
    const forward = edgeKey(fromUserId, toUserId);
    const reverse = edgeKey(toUserId, fromUserId);
    const revAmt = bilateral.get(reverse) ?? 0;

    if (revAmt > amount) {
      bilateral.set(reverse, revAmt - amount);
    } else if (revAmt > 0) {
      bilateral.delete(reverse);
      const remaining = amount - revAmt;
      if (remaining > 0) bilateral.set(forward, (bilateral.get(forward) ?? 0) + remaining);
    } else {
      bilateral.set(forward, (bilateral.get(forward) ?? 0) + amount);
    }
  };

  for (const exp of expenses) {
    const activePayers = exp.payers.filter((p) => p.paidAmountMinor > 0);
    if (activePayers.length === 0) continue;

    for (const split of exp.splits) {
      if (split.owedAmountMinor <= 0) continue;
      if (activePayers.length === 1) {
        addDebt(split.userId, activePayers[0].userId, split.owedAmountMinor);
      } else {
        const allocated = allocateByWeights(
          split.owedAmountMinor,
          activePayers.map((p) => ({ userId: p.userId, weight: BigInt(p.paidAmountMinor) })),
        );
        for (const [payerId, portion] of allocated.entries()) {
          addDebt(split.userId, payerId, portion);
        }
      }
    }
  }

  for (const st of settlements) {
    if (st.status !== 'confirmed') continue;
    // Paying from -> to reduces debt from -> to (equivalently adds debt to -> from)
    addDebt(st.toUserId, st.fromUserId, st.amountMinor);
  }

  const edges: DebtEdge[] = [];
  for (const [key, amountMinor] of bilateral.entries()) {
    if (amountMinor <= 0) continue;
    const [fromUserId, toUserId] = key.split('\0');
    edges.push({ fromUserId, toUserId, amountMinor });
  }

  return edges.sort((a, b) => b.amountMinor - a.amountMinor || compareId(a.fromUserId, b.fromUserId));
}
