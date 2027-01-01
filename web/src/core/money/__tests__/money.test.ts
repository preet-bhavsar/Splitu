import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeDetailedBalances,
  computePairwiseDebts,
  formatINR,
  parsePercentageToBps,
  parseRupeesToPaise,
  simplifyDebts,
  splitByPercentage,
  splitByShares,
  splitEqual,
  splitExact,
} from '../index.ts';
import { buildUpiUri, isValidUpiId } from '../../upi/upi.ts';
import type { Expense, Settlement } from '@/types/models';

describe('Splitu Web integer-paise money engine', () => {
  it('parses decimal rupees to exact integer paise without floating-point drift', () => {
    assert.equal(parseRupeesToPaise('19.99'), 1999);
    assert.equal(parseRupeesToPaise('₹1,25,000.5'), 12500050);
    assert.equal(parseRupeesToPaise('0.1'), 10);
    assert.equal(parseRupeesToPaise('10.123'), null);
    assert.equal(parseRupeesToPaise('-50'), null);
    assert.match(formatINR(125050), /1,250\.50/);
  });

  it('splits ₹100 equally 3 ways with exact rounding conservation', () => {
    const res = splitEqual(10000, [
      { userId: 'b', isIncluded: true },
      { userId: 'a', isIncluded: true },
      { userId: 'c', isIncluded: true },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.splits.reduce((s, x) => s + x.owedAmountMinor, 0), 10000);
  });

  it('validates unequal exact splits', () => {
    const bad = splitExact(5000, [
      { userId: 'a', amountMinor: 2000, isIncluded: true },
      { userId: 'b', amountMinor: 2500, isIncluded: true },
    ]);
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.deltaMinor, 500);
  });

  it('splits by percentage (basis points) and shares accurately', () => {
    assert.equal(parsePercentageToBps('33.33'), 3333);
    const pct = splitByPercentage(10001, [
      { userId: 'a', percentageBps: 3334, isIncluded: true },
      { userId: 'b', percentageBps: 3333, isIncluded: true },
      { userId: 'c', percentageBps: 3333, isIncluded: true },
    ]);
    assert.equal(pct.ok, true);
    if (pct.ok) assert.equal(pct.splits.reduce((s, x) => s + x.owedAmountMinor, 0), 10001);

    const sh = splitByShares(10000, [
      { userId: 'a', shares: '1.5', isIncluded: true },
      { userId: 'b', shares: '1', isIncluded: true },
      { userId: 'c', shares: '0.5', isIncluded: true },
    ]);
    assert.equal(sh.ok, true);
    if (sh.ok) assert.equal(sh.splits.reduce((s, x) => s + x.owedAmountMinor, 0), 10000);
  });

  it('optimizes chain debt: Rahul owes Preet ₹500 & Aman owes Rahul ₹500 => Aman pays Preet ₹500', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        groupId: 'g1',
        title: 'Ticket 1',
        totalAmountMinor: 50000,
        currency: 'INR',
        category: 'Entertainment',
        splitType: 'exact',
        payers: [{ userId: 'preet', paidAmountMinor: 50000 }],
        splits: [{ userId: 'rahul', owedAmountMinor: 50000, percentageBps: null, shares: null, isIncluded: true }],
        expenseDate: '2026-12-01',
        createdBy: 'preet',
        updatedBy: 'preet',
        version: 1,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'e2',
        groupId: 'g1',
        title: 'Cab',
        totalAmountMinor: 50000,
        currency: 'INR',
        category: 'Transport',
        splitType: 'exact',
        payers: [{ userId: 'rahul', paidAmountMinor: 50000 }],
        splits: [{ userId: 'aman', owedAmountMinor: 50000, percentageBps: null, shares: null, isIncluded: true }],
        expenseDate: '2026-12-02',
        createdBy: 'rahul',
        updatedBy: 'rahul',
        version: 1,
        createdAt: '',
        updatedAt: '',
      },
    ];
    const settlements: Settlement[] = [
      {
        id: 's_pending',
        groupId: 'g1',
        fromUserId: 'aman',
        toUserId: 'preet',
        amountMinor: 20000,
        currency: 'INR',
        method: 'upi',
        status: 'pending',
        createdBy: 'aman',
        paidAt: '',
        createdAt: '',
      },
    ];
    const detailed = computeDetailedBalances(expenses, settlements);
    const nets = new Map([...detailed.entries()].map(([id, b]) => [id, b.netMinor]));
    assert.deepEqual(simplifyDebts(nets), [
      { fromUserId: 'aman', toUserId: 'preet', amountMinor: 50000 },
    ]);
    assert.equal(computePairwiseDebts(expenses, settlements).length, 2);
  });

  it('builds valid NPCI UPI links and validates VPAs', () => {
    assert.equal(isValidUpiId('preet.singh@okicici'), true);
    assert.equal(isValidUpiId('not-a-vpa'), false);
    const uri = buildUpiUri({
      vpa: 'preet@okicici',
      payeeName: 'Preet Singh',
      amountMinor: 50000,
      note: 'Concert split',
      transactionRef: 'SPL123',
    });
    assert.match(uri, /^upi:\/\/pay\?pa=preet%40okicici/);
    assert.match(uri, /am=500\.00/);
  });
});
