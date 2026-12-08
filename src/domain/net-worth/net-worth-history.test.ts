import { describe, expect, it } from 'vitest';

import { computeNetWorthHistory } from './net-worth-history';

describe('computeNetWorthHistory', () => {
  it('reconstructs historical net worth across transactions and debt repayments', () => {
    // Current state on 2026-12-08:
    // Cash balance = 1,200,000 (started at 1,000,000; +500k income on Dec 1; -300k debt payment on Dec 5).
    // Debt started Nov 15 for 600,000 (two 300k installments, #1 paid on Dec 5 by tx-pay).
    const history = computeNetWorthHistory({
      dates: [
        { key: '2026-10', label: 'Oct', date: '2026-10-31' },
        { key: '2026-11', label: 'Nov', date: '2026-11-30' },
        { key: '2026-12', label: 'Dec', date: '2026-12-08' },
      ],
      accounts: [{ id: 'cash', currency: 'IDR', balance: 1_200_000 }],
      transactionsAfterEarliest: [
        { id: 'tx-inc', kind: 'income', date: '2026-12-01', accountId: 'cash', amount: 500_000 },
        { id: 'tx-pay', kind: 'expense', date: '2026-12-05', accountId: 'cash', amount: 300_000 },
      ],
      debts: [
        {
          start: '2026-11-15',
          currency: 'IDR',
          installments: [
            { amount: 300_000, paidBy: 'tx-pay' },
            { amount: 300_000, paidBy: null },
          ],
        },
      ],
      latestRate: { idrPerUsd: 16_000 },
    });

    // Oct 31: balance 1,000,000, debt not started -> 1,000,000
    // Nov 30: balance 1,000,000, debt remaining 600,000 -> 400,000
    // Dec 08: balance 1,200,000, debt remaining 300,000 -> 900,000
    expect(history.points.map((p) => p.netWorth)).toEqual([1_000_000, 400_000, 900_000]);
    expect(history.delta).toBe(500_000);
    expect(history.deltaPercent).toBe(125);
  });
});
