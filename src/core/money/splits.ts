/**
 * Exact deterministic split allocators using integer math and largest-remainder tie-breaking.
 * Invariant: SUM(result.owedAmountMinor) === totalAmountMinor whenever valid.
 */
import { assertSafeIntegerMinor, parseShareToScaled } from './money';

export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';

export interface SplitAllocation {
  userId: string;
  owedAmountMinor: number;
  percentageBps: number | null;
  shares: string | null;
  isIncluded: boolean;
}

export interface ExactSplitInput {
  userId: string;
  amountMinor: number;
  isIncluded: boolean;
}

export interface PercentageSplitInput {
  userId: string;
  percentageBps: number;
  isIncluded: boolean;
}

export interface ShareSplitInput {
  userId: string;
  shares: string | number;
  isIncluded: boolean;
}

export type SplitResult =
  | { ok: true; splits: SplitAllocation[] }
  | { ok: false; error: string; deltaMinor?: number; deltaBps?: number };

function compareUserId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Allocates `totalMinor` proportionally by positive integer weights using BigInt
 * largest-remainder method (tie-broken by `userId` ASC for determinism).
 */
export function allocateByWeights(
  totalMinor: number,
  weighted: Array<{ userId: string; weight: bigint }>,
): Map<string, number> {
  assertSafeIntegerMinor(totalMinor, 'totalMinor');
  if (totalMinor < 0) {
    throw new Error('totalMinor cannot be negative');
  }

  const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0n);
  if (weighted.length === 0 || totalWeight <= 0n) {
    throw new Error('Total weight must be greater than zero');
  }

  const totalBig = BigInt(totalMinor);
  const provisional = weighted.map((item) => {
    if (item.weight < 0n) throw new Error('Weights cannot be negative');
    const numerator = totalBig * item.weight;
    const base = numerator / totalWeight;
    const remainder = numerator % totalWeight;
    return { userId: item.userId, base, remainder };
  });

  const allocatedSum = provisional.reduce((acc, item) => acc + item.base, 0n);
  let leftover = Number(totalBig - allocatedSum);

  // Order indices by largest fractional remainder, then deterministic userId ASC
  const ranked = [...provisional].sort((a, b) => {
    if (a.remainder !== b.remainder) {
      return b.remainder > a.remainder ? 1 : -1;
    }
    return compareUserId(a.userId, b.userId);
  });

  const result = new Map<string, number>();
  for (const item of provisional) {
    result.set(item.userId, Number(item.base));
  }
  for (let i = 0; i < leftover; i++) {
    const target = ranked[i % ranked.length];
    result.set(target.userId, (result.get(target.userId) ?? 0) + 1);
  }

  return result;
}

export function splitEqual(
  totalMinor: number,
  members: Array<{ userId: string; isIncluded: boolean }>,
): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one person to split with' };
  }

  const allocated = allocateByWeights(
    totalMinor,
    included.map((m) => ({ userId: m.userId, weight: 1n })),
  );

  return {
    ok: true,
    splits: members.map((m) => ({
      userId: m.userId,
      owedAmountMinor: m.isIncluded ? (allocated.get(m.userId) ?? 0) : 0,
      percentageBps: null,
      shares: null,
      isIncluded: m.isIncluded,
    })),
  };
}

export function splitExact(totalMinor: number, members: ExactSplitInput[]): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Amount must be greater than zero' };
  }
  if (members.some((m) => !Number.isSafeInteger(m.amountMinor) || m.amountMinor < 0)) {
    return { ok: false, error: 'Individual amounts cannot be negative' };
  }

  const sum = members.reduce((acc, m) => acc + (m.isIncluded ? m.amountMinor : 0), 0);
  const deltaMinor = totalMinor - sum;
  if (deltaMinor !== 0) {
    return {
      ok: false,
      error: deltaMinor > 0 ? 'Assigned amounts are less than the total' : 'Assigned amounts exceed the total',
      deltaMinor,
    };
  }

  return {
    ok: true,
    splits: members.map((m) => ({
      userId: m.userId,
      owedAmountMinor: m.isIncluded ? m.amountMinor : 0,
      percentageBps: null,
      shares: null,
      isIncluded: m.isIncluded,
    })),
  };
}

export function splitByPercentage(totalMinor: number, members: PercentageSplitInput[]): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one person to split with' };
  }
  if (included.some((m) => !Number.isSafeInteger(m.percentageBps) || m.percentageBps < 0)) {
    return { ok: false, error: 'Percentages must be non-negative' };
  }

  const totalBps = included.reduce((acc, m) => acc + m.percentageBps, 0);
  const deltaBps = 10000 - totalBps;
  if (deltaBps !== 0) {
    return {
      ok: false,
      error: deltaBps > 0 ? 'Percentages must add up to 100%' : 'Percentages exceed 100%',
      deltaBps,
    };
  }

  const allocated = allocateByWeights(
    totalMinor,
    included.map((m) => ({ userId: m.userId, weight: BigInt(m.percentageBps) })),
  );

  return {
    ok: true,
    splits: members.map((m) => ({
      userId: m.userId,
      owedAmountMinor: m.isIncluded ? (allocated.get(m.userId) ?? 0) : 0,
      percentageBps: m.isIncluded ? m.percentageBps : 0,
      shares: null,
      isIncluded: m.isIncluded,
    })),
  };
}

export function splitByShares(totalMinor: number, members: ShareSplitInput[]): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one person to split with' };
  }

  const parsedWeights: Array<{ userId: string; weight: bigint; raw: string }> = [];
  for (const m of included) {
    const raw = String(m.shares).trim();
    const scaled = parseShareToScaled(raw, 4);
    if (scaled === null || scaled <= 0n) {
      return { ok: false, error: 'Included shares must be positive numbers (up to 4 decimals)' };
    }
    parsedWeights.push({ userId: m.userId, weight: scaled, raw });
  }

  const allocated = allocateByWeights(
    totalMinor,
    parsedWeights.map(({ userId, weight }) => ({ userId, weight })),
  );

  const rawByUser = new Map(parsedWeights.map((w) => [w.userId, w.raw]));

  return {
    ok: true,
    splits: members.map((m) => ({
      userId: m.userId,
      owedAmountMinor: m.isIncluded ? (allocated.get(m.userId) ?? 0) : 0,
      percentageBps: null,
      shares: m.isIncluded ? (rawByUser.get(m.userId) ?? null) : null,
      isIncluded: m.isIncluded,
    })),
  };
}

/**
 * Validates that payer entries are non-negative integers summing to `totalMinor`.
 */
export function validatePayers(
  totalMinor: number,
  payers: Array<{ userId: string; paidAmountMinor: number }>,
): { ok: true } | { ok: false; error: string; deltaMinor: number } {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Amount must be greater than zero', deltaMinor: 0 };
  }
  if (payers.some((p) => !Number.isSafeInteger(p.paidAmountMinor) || p.paidAmountMinor < 0)) {
    return { ok: false, error: 'Paid amounts cannot be negative', deltaMinor: 0 };
  }
  const sum = payers.reduce((acc, p) => acc + p.paidAmountMinor, 0);
  const deltaMinor = totalMinor - sum;
  if (deltaMinor !== 0) {
    return {
      ok: false,
      error: deltaMinor > 0 ? 'Paid amounts are less than total' : 'Paid amounts exceed total',
      deltaMinor,
    };
  }
  return { ok: true };
}
