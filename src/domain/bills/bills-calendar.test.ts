import { describe, expect, it } from 'vitest';

import { buildBillsCalendar } from './bills-calendar';

describe('buildBillsCalendar', () => {
  it('merges subscriptions and debt installments with paid, upcoming, overdue, and paused states', () => {
    const view = buildBillsCalendar({
      monthKey: '2026-12',
      today: '2026-12-10',
      subscriptions: [
        {
          id: 'sub-1',
          name: 'Spotify',
          currency: 'IDR',
          charge: 55_000,
          frequency: { unit: 'month', every: 1 },
          start: '2026-01-05',
          end: null,
          pausedUntil: null,
          postedThrough: '2026-12-05',
        },
        {
          id: 'sub-2',
          name: 'Gym',
          currency: 'IDR',
          charge: 300_000,
          frequency: { unit: 'month', every: 1 },
          start: '2026-01-15',
          end: null,
          pausedUntil: '2027-01-15',
          postedThrough: '2026-11-15',
        },
      ],
      debts: [
        {
          id: 'debt-1',
          name: 'Laptop',
          currency: 'IDR',
          tenor: 3,
          installments: [
            { id: 'inst-1', number: 1, dueDate: '2026-12-03', amount: 500_000, paidBy: null },
            { id: 'inst-2', number: 2, dueDate: '2026-12-20', amount: 500_000, paidBy: null },
            { id: 'inst-3', number: 3, dueDate: '2027-01-20', amount: 500_000, paidBy: null },
          ],
        },
      ],
    });

    expect(view.monthKey).toBe('2026-12');
    expect(view.prevMonthKey).toBe('2026-11');
    expect(view.nextMonthKey).toBe('2027-01');
    expect(view.bills.map((b) => [b.title, b.date, b.status])).toEqual([
      ['Laptop', '2026-12-03', 'overdue'],
      ['Spotify', '2026-12-05', 'paid'],
      ['Gym', '2026-12-15', 'paused'],
      ['Laptop', '2026-12-20', 'upcoming'],
    ]);
    // Paused bills are excluded from total/remaining.
    expect(view.summary.totalByCurrency).toEqual([['IDR', 1_055_000]]);
    expect(view.summary.paidByCurrency).toEqual([['IDR', 55_000]]);
    expect(view.summary.remainingByCurrency).toEqual([['IDR', 1_000_000]]);
    expect(view.summary.overdueCount).toBe(1);
    expect(view.cells.length % 7).toBe(0);
  });
});
