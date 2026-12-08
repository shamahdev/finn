import { describe, expect, it } from 'vitest';

import { buildSpendingHeatmap } from './spending-heatmap';

describe('buildSpendingHeatmap', () => {
  it('aggregates daily expenses, assigns intensity levels, and converts USD', () => {
    const heatmap = buildSpendingHeatmap({
      period: { key: '2026-12', start: '2026-12-01', end: '2026-12-05' },
      transactions: [
        { kind: 'expense', date: '2026-12-01', accountId: 'idr', amount: 50_000 },
        { kind: 'expense', date: '2026-12-03', accountId: 'idr', amount: 100_000 },
        { kind: 'expense', date: '2026-12-03', accountId: 'usd', amount: 1000 }, // $10 = Rp160,000
        { kind: 'income', date: '2026-12-04', accountId: 'idr', amount: 5_000_000 },
      ],
      currencyOf: (id) => (id === 'usd' ? 'USD' : 'IDR'),
      defaultCurrency: 'IDR',
      latestRate: { idrPerUsd: 16_000 },
    });

    expect(heatmap.days).toHaveLength(5);
    expect(heatmap.activeDays).toBe(2);
    expect(heatmap.peakDay).toEqual({ date: '2026-12-03', amount: 260_000 });
    expect(heatmap.days.map((d) => [d.date, d.amount, d.level])).toEqual([
      ['2026-12-01', 50_000, 1],
      ['2026-12-02', 0, 0],
      ['2026-12-03', 260_000, 4],
      ['2026-12-04', 0, 0],
      ['2026-12-05', 0, 0],
    ]);
  });
});
