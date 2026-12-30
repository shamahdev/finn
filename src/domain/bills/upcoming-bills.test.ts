import { expect, it } from 'vitest';

import { upcomingBills } from './bills-calendar';

it('lists overdue bills of any age and those due in the next 30 days, across months', () => {
  const subscription = {
    currency: 'IDR',
    charge: 55_000,
    frequency: { unit: 'month', every: 1 },
    end: null,
  } as const;
  const bills = upcomingBills({
    today: '2026-12-30',
    subscriptions: [
      {
        ...subscription,
        id: 'sub-1',
        name: 'Spotify',
        start: '2026-01-05',
        pausedUntil: null,
        postedThrough: '2026-12-30',
      },
      {
        ...subscription,
        id: 'sub-2',
        name: 'Gym',
        start: '2026-01-15',
        pausedUntil: '2027-02-15',
        postedThrough: '2026-12-30',
      },
    ],
    debts: [
      {
        id: 'debt-1',
        name: 'Laptop',
        label: null,
        currency: 'IDR',
        tenor: 4,
        installments: [
          { id: 'inst-1', number: 1, dueDate: '2026-09-03', amount: 500_000, paidBy: null },
          { id: 'inst-2', number: 2, dueDate: '2026-12-03', amount: 500_000, paidBy: 'tx-1' },
          { id: 'inst-3', number: 3, dueDate: '2027-01-29', amount: 500_000, paidBy: null },
          { id: 'inst-4', number: 4, dueDate: '2027-01-30', amount: 500_000, paidBy: null },
        ],
      },
    ],
  });

  expect(bills.map((bill) => [bill.title, bill.date, bill.status])).toEqual([
    ['Laptop', '2026-09-03', 'overdue'],
    ['Spotify', '2027-01-05', 'upcoming'],
    ['Laptop', '2027-01-29', 'upcoming'],
  ]);
});
