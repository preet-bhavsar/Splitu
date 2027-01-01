import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeNetBalances,
  computePairwiseDebts,
  formatBps,
  formatMoney,
  minorToPlainDecimal,
  parseAmountToMinor,
  parsePercentageToBps,
  simplifyDebts,
  splitByPercentage,
  splitByShares,
  splitEqual,
  splitExact,
  validatePayers,
} from '../index.ts';
import { buildUpiUri, isValidUpiId } from '../../upi/upi.ts';

describe('parseAmountToMinor & formatting (zero float drift)', () => {
  it('parses tricky decimals without IEEE-754 drift', () => {
    assert.equal(parseAmountToMinor('19.99', 'INR'), 1999);
    assert.equal(parseAmountToMinor('0.1', 'INR'), 10);
    assert.equal(parseAmountToMinor('1,25,000.5', 'INR'), 12500050);
    assert.equal(parseAmountToMinor('₹450', 'INR'), 45000);
    assert.equal(parseAmountToMinor('1000', 'JPY'), 1000);
  });

  it('rejects invalid or overly precise inputs', () => {
    assert.equal(parseAmountToMinor('', 'INR'), null);
    assert.equal(parseAmountToMinor('-10', 'INR'), null);
    assert.equal(parseAmountToMinor('10.123', 'INR'), null);
    assert.equal(parseAmountToMinor('abc', 'INR'), null);
    assert.equal(parseAmountToMinor('10.5', 'JPY'), null);
  });

  it('formats minor units accurately', () => {
    assert.equal(minorToPlainDecimal(125050, 'INR'), '1250.50');
    assert.equal(minorToPlainDecimal(5, 'INR'), '0.05');
    assert.equal(minorToPlainDecimal(-4200, 'INR'), '-42.00');
    assert.match(formatMoney(125050, 'INR'), /1,250\.50/);
    assert.equal(parsePercentageToBps('33.33'), 3333);
    assert.equal(parsePercentageToBps('100'), 10000);
    assert.equal(formatBps(3333), '33.33%');
    assert.equal(formatBps(5000), '50%');
  });
});

describe('exact split algorithms', () => {
  it('equal split distributes remainder paise deterministically', () => {
    const res = splitEqual(10000, [
      { userId: 'u_b', isIncluded: true },
      { userId: 'u_a', isIncluded: true },
      { userId: 'u_c', isIncluded: true },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const sum = res.splits.reduce((acc, s) => acc + s.owedAmountMinor, 0);
    assert.equal(sum, 10000);
    const byId = Object.fromEntries(res.splits.map((s) => [s.userId, s.owedAmountMinor]));
    assert.equal(byId.u_a, 3334);
    assert.equal(byId.u_b, 3333);
    assert.equal(byId.u_c, 3333);
  });

  it('equal split excludes unchecked members', () => {
    const res = splitEqual(5000, [
      { userId: 'a', isIncluded: true },
      { userId: 'b', isIncluded: false },
      { userId: 'c', isIncluded: true },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.splits[0].owedAmountMinor, 2500);
    assert.equal(res.splits[1].owedAmountMinor, 0);
    assert.equal(res.splits[2].owedAmountMinor, 2500);
  });

  it('exact split validates delta accurately', () => {
    const bad = splitExact(1000, [
      { userId: 'a', amountMinor: 400, isIncluded: true },
      { userId: 'b', amountMinor: 500, isIncluded: true },
    ]);
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.deltaMinor, 100);

    const good = splitExact(1000, [
      { userId: 'a', amountMinor: 400, isIncluded: true },
      { userId: 'b', amountMinor: 600, isIncluded: true },
    ]);
    assert.equal(good.ok, true);
  });

  it('percentage split uses basis points and sums exactly', () => {
    const res = splitByPercentage(10001, [
      { userId: 'a', percentageBps: 3334, isIncluded: true },
      { userId: 'b', percentageBps: 3333, isIncluded: true },
      { userId: 'c', percentageBps: 3333, isIncluded: true },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.splits.reduce((a, s) => a + s.owedAmountMinor, 0), 10001);

    const bad = splitByPercentage(10000, [
      { userId: 'a', percentageBps: 5000, isIncluded: true },
      { userId: 'b', percentageBps: 4000, isIncluded: true },
    ]);
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.deltaBps, 1000);
  });

  it('shares split handles fractional shares with exact sum', () => {
    const res = splitByShares(10000, [
      { userId: 'a', shares: '1.5', isIncluded: true },
      { userId: 'b', shares: '1', isIncluded: true },
      { userId: 'c', shares: '0.5', isIncluded: true },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.splits[0].owedAmountMinor, 5000);
    assert.equal(res.splits[1].owedAmountMinor, 3333);
    assert.equal(res.splits[2].owedAmountMinor, 1667);
    assert.equal(res.splits.reduce((a, s) => a + s.owedAmountMinor, 0), 10000);
  });

  it('validates multi-payer sums', () => {
    assert.equal(
      validatePayers(10000, [
        { userId: 'a', paidAmountMinor: 6000 },
        { userId: 'b', paidAmountMinor: 4000 },
      ]).ok,
      true,
    );
    const mismatch = validatePayers(10000, [
      { userId: 'a', paidAmountMinor: 6000 },
      { userId: 'b', paidAmountMinor: 3500 },
    ]);
    assert.equal(mismatch.ok, false);
  });

  it('randomized invariant: splits always conserve exact total across 500 cases', () => {
    for (let i = 1; i <= 500; i++) {
      const total = i * 137 + 1;
      const count = (i % 7) + 1;
      const members = Array.from({ length: count }, (_, idx) => ({
        userId: `u${idx}`,
        isIncluded: true,
      }));
      const eq = splitEqual(total, members);
      assert.equal(eq.ok, true);
      if (eq.ok) {
        assert.equal(eq.splits.reduce((s, x) => s + x.owedAmountMinor, 0), total);
      }

      const sh = splitByShares(
        total,
        members.map((m, idx) => ({ ...m, shares: `${idx + 1}.25` })),
      );
      assert.equal(sh.ok, true);
      if (sh.ok) {
        assert.equal(sh.splits.reduce((s, x) => s + x.owedAmountMinor, 0), total);
      }
    }
  });
});

describe('balances, pairwise debts & debt simplification', () => {
  it('ignores pending/rejected settlements and preserves net conservation', () => {
    const expenses = [
      {
        totalAmountMinor: 9000,
        payers: [{ userId: 'alice', paidAmountMinor: 9000 }],
        splits: [
          { userId: 'alice', owedAmountMinor: 3000 },
          { userId: 'bob', owedAmountMinor: 3000 },
          { userId: 'carol', owedAmountMinor: 3000 },
        ],
      },
      {
        totalAmountMinor: 6000,
        payers: [{ userId: 'bob', paidAmountMinor: 6000 }],
        splits: [
          { userId: 'alice', owedAmountMinor: 2000 },
          { userId: 'bob', owedAmountMinor: 2000 },
          { userId: 'carol', owedAmountMinor: 2000 },
        ],
      },
    ];
    const settlements = [
      { fromUserId: 'carol', toUserId: 'alice', amountMinor: 1000, status: 'pending' as const },
      { fromUserId: 'carol', toUserId: 'bob', amountMinor: 500, status: 'confirmed' as const },
    ];

    const nets = computeNetBalances(expenses, settlements);
    // Alice: paid 9000, owed 5000 => +4000
    // Bob: paid 6000, owed 5000, received 500 => +500
    // Carol: paid 0, owed 5000, sent 500 => -4500
    assert.equal(nets.get('alice'), 4000);
    assert.equal(nets.get('bob'), 500);
    assert.equal(nets.get('carol'), -4500);

    const simplified = simplifyDebts(nets);
    assert.equal(simplified.length, 2);
    assert.deepEqual(simplified, [
      { fromUserId: 'carol', toUserId: 'alice', amountMinor: 4000 },
      { fromUserId: 'carol', toUserId: 'bob', amountMinor: 500 },
    ]);

    const pairwise = computePairwiseDebts(expenses, settlements);
    // Verify pairwise net sums equal exact ledger nets
    const check = new Map<string, number>();
    for (const e of pairwise) {
      check.set(e.fromUserId, (check.get(e.fromUserId) ?? 0) - e.amountMinor);
      check.set(e.toUserId, (check.get(e.toUserId) ?? 0) + e.amountMinor);
    }
    assert.equal(check.get('alice'), 4000);
    assert.equal(check.get('bob'), 500);
    assert.equal(check.get('carol'), -4500);
  });

  it('handles multi-payer expenses in pairwise mode with exact net conservation', () => {
    const expenses = [
      {
        totalAmountMinor: 10000,
        payers: [
          { userId: 'alice', paidAmountMinor: 7000 },
          { userId: 'bob', paidAmountMinor: 3000 },
        ],
        splits: [
          { userId: 'alice', owedAmountMinor: 3334 },
          { userId: 'bob', owedAmountMinor: 3333 },
          { userId: 'carol', owedAmountMinor: 3333 },
        ],
      },
    ];
    const nets = computeNetBalances(expenses, []);
    const pairwise = computePairwiseDebts(expenses, []);
    const check = new Map<string, number>();
    for (const e of pairwise) {
      check.set(e.fromUserId, (check.get(e.fromUserId) ?? 0) - e.amountMinor);
      check.set(e.toUserId, (check.get(e.toUserId) ?? 0) + e.amountMinor);
    }
    assert.equal(check.get('alice'), nets.get('alice'));
    assert.equal(check.get('bob'), nets.get('bob'));
    assert.equal(check.get('carol'), nets.get('carol'));
  });
});

describe('UPI builder & validation', () => {
  it('validates real VPA formats', () => {
    assert.equal(isValidUpiId('priya.sharma@okicici'), true);
    assert.equal(isValidUpiId('9876543210@ybl'), true);
    assert.equal(isValidUpiId('invalid-vpa'), false);
    assert.equal(isValidUpiId('a@b'), false);
  });

  it('builds encoded NPCI upi://pay deep link', () => {
    const uri = buildUpiUri({
      vpa: 'priya@okicici',
      payeeName: 'Priya Sharma',
      amountMinor: 45050,
      note: 'Goa Trip Dinner!',
      transactionRef: 'SPL123ABC',
    });
    assert.match(uri, /^upi:\/\/pay\?/);
    assert.match(uri, /pa=priya%40okicici/);
    assert.match(uri, /pn=Priya%20Sharma/);
    assert.match(uri, /am=450\.50/);
    assert.match(uri, /cu=INR/);
    assert.match(uri, /tr=SPL123ABC/);
  });
});
