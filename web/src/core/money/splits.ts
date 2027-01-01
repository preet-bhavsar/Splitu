import { assertSafeIntegerMinor, parseShareToScaled } from './money.ts';
import type { ExpenseSplit } from '@/types/models';

export type SplitResult =
  | { ok: true; splits: ExpenseSplit[] }
  | { ok: false; error: string; deltaMinor?: number; deltaBps?: number };

function cmpId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Largest-remainder proportional allocator using BigInt math.
 * Deterministic tie-breaking by userId ASC.
 */
export function allocateByWeights(
  totalMinor: number,
  weighted: Array<{ userId: string; weight: bigint }>,
): Map<string, number> {
  assertSafeIntegerMinor(totalMinor, 'totalMinor');
  if (totalMinor < 0) throw new Error('totalMinor cannot be negative');
  const totalWeight = weighted.reduce((acc, i) => acc + i.weight, 0n);
  if (weighted.length === 0 || totalWeight <= 0n) {
    throw new Error('Total weight must be greater than zero');
  }

  const totalBig = BigInt(totalMinor);
  const rows = weighted.map((item) => {
    if (item.weight < 0n) throw new Error('Weights cannot be negative');
    const num = totalBig * item.weight;
    return {
      userId: item.userId,
      base: num / totalWeight,
      rem: num % totalWeight,
    };
  });

  const baseSum = rows.reduce((acc, r) => acc + r.base, 0n);
  const leftover = Number(totalBig - baseSum);

  const ranked = [...rows].sort((a, b) => {
    if (a.rem !== b.rem) return b.rem > a.rem ? 1 : -1;
    return cmpId(a.userId, b.userId);
  });

  const out = new Map<string, number>();
  for (const r of rows) out.set(r.userId, Number(r.base));
  for (let i = 0; i < leftover; i++) {
    const target = ranked[i % ranked.length];
    out.set(target.userId, (out.get(target.userId) ?? 0) + 1);
  }
  return out;
}

export function splitEqual(
  totalMinor: number,
  members: Array<{ userId: string; isIncluded: boolean }>,
): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Total amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one participant' };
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

export function splitExact(
  totalMinor: number,
  members: Array<{ userId: string; amountMinor: number; isIncluded: boolean }>,
): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Total amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one participant' };
  }
  if (included.some((m) => !Number.isSafeInteger(m.amountMinor) || m.amountMinor < 0)) {
    return { ok: false, error: 'Amounts must be valid non-negative numbers' };
  }

  const sum = included.reduce((acc, m) => acc + m.amountMinor, 0);
  const deltaMinor = totalMinor - sum;
  if (deltaMinor !== 0) {
    return {
      ok: false,
      error: deltaMinor > 0 ? 'Individual amounts are less than the total' : 'Individual amounts exceed the total',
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

export function splitByPercentage(
  totalMinor: number,
  members: Array<{ userId: string; percentageBps: number; isIncluded: boolean }>,
): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Total amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one participant' };
  }
  if (included.some((m) => !Number.isSafeInteger(m.percentageBps) || m.percentageBps < 0)) {
    return { ok: false, error: 'Percentages must be non-negative' };
  }

  const bpsSum = included.reduce((acc, m) => acc + m.percentageBps, 0);
  const deltaBps = 10000 - bpsSum;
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

export function splitByShares(
  totalMinor: number,
  members: Array<{ userId: string; shares: string | number; isIncluded: boolean }>,
): SplitResult {
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return { ok: false, error: 'Total amount must be greater than zero' };
  }
  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return { ok: false, error: 'Select at least one participant' };
  }

  const weights: Array<{ userId: string; weight: bigint; raw: string }> = [];
  for (const m of included) {
    const raw = String(m.shares).trim();
    const scaled = parseShareToScaled(raw, 4);
    if (scaled === null || scaled <= 0n) {
      return { ok: false, error: 'Each included participant needs positive shares' };
    }
    weights.push({ userId: m.userId, weight: scaled, raw });
  }

  const allocated = allocateByWeights(
    totalMinor,
    weights.map(({ userId, weight }) => ({ userId, weight })),
  );
  const rawMap = new Map(weights.map((w) => [w.userId, w.raw]));

  return {
    ok: true,
    splits: members.map((m) => ({
      userId: m.userId,
      owedAmountMinor: m.isIncluded ? (allocated.get(m.userId) ?? 0) : 0,
      percentageBps: null,
      shares: m.isIncluded ? (rawMap.get(m.userId) ?? null) : null,
      isIncluded: m.isIncluded,
    })),
  };
}
