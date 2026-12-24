// Plain calendar helper with no Effect import, so client and server share types (ADR 0004).

import { debtTitle } from '../debt/debt-terms';
import type { Currency } from '../money/amounts';
import { isoDate } from '../period/period';
import { occurrencesBetween } from '../schedule/recurrence';
import type { Frequency } from '../schedule/recurrence';

export type BillKind = 'subscription' | 'installment';
export type BillStatus = 'paid' | 'upcoming' | 'overdue' | 'paused';

export type BillItem = {
  readonly id: string;
  readonly kind: BillKind;
  readonly title: string;
  readonly subtitle: string;
  readonly date: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly status: BillStatus;
};

export type CurrencyTotal = readonly [Currency, number];

export type BillsMonthView = {
  readonly monthKey: string;
  readonly label: string;
  readonly prevMonthKey: string;
  readonly nextMonthKey: string;
  readonly bills: ReadonlyArray<BillItem>;
  readonly summary: {
    readonly totalByCurrency: ReadonlyArray<CurrencyTotal>;
    readonly paidByCurrency: ReadonlyArray<CurrencyTotal>;
    readonly remainingByCurrency: ReadonlyArray<CurrencyTotal>;
    readonly overdueCount: number;
  };
};

export type SubscriptionForCalendar = {
  readonly id: string;
  readonly name: string;
  readonly currency: Currency;
  readonly charge: number;
  readonly frequency: Frequency;
  readonly start: string;
  readonly end: string | null;
  readonly pausedUntil: string | null;
  readonly postedThrough: string;
};

export type DebtForCalendar = {
  readonly id: string;
  readonly name: string;
  readonly label: string | null;
  readonly currency: Currency;
  readonly tenor: number;
  readonly installments: ReadonlyArray<{
    readonly id: string;
    readonly number: number;
    readonly dueDate: string;
    readonly amount: number;
    readonly paidBy: string | null;
  }>;
};

const lastDayOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const parseMonthKey = (monthKey: string) => {
  const [year = 2026, month = 1] = monthKey.split('-').map(Number);
  return { year, month };
};

const sumCurrencies = (items: ReadonlyArray<BillItem>): ReadonlyArray<CurrencyTotal> => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.amount);
  }
  return [...totals.entries()];
};

export const buildBillsCalendar = (input: {
  readonly monthKey: string;
  readonly today: string;
  readonly subscriptions: ReadonlyArray<SubscriptionForCalendar>;
  readonly debts: ReadonlyArray<DebtForCalendar>;
}): BillsMonthView => {
  const { year, month } = parseMonthKey(input.monthKey);
  const monthStart = isoDate(year, month, 1);
  const monthEnd = isoDate(year, month, lastDayOf(year, month));
  const prevMonthKey = isoDate(year, month - 1, 1).slice(0, 7);
  const nextMonthKey = isoDate(year, month + 1, 1).slice(0, 7);
  const label = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const bills: Array<BillItem> = [];

  for (const sub of input.subscriptions) {
    for (const due of occurrencesBetween(sub, monthStart, monthEnd)) {
      let status: BillStatus;
      if (due <= sub.postedThrough) {
        status = 'paid';
      } else if (sub.pausedUntil !== null && due <= sub.pausedUntil) {
        status = 'paused';
      } else {
        status = 'upcoming';
      }
      bills.push({
        id: `sub:${sub.id}:${due}`,
        kind: 'subscription',
        title: sub.name,
        subtitle: 'Subscription',
        date: due,
        amount: sub.charge,
        currency: sub.currency,
        status,
      });
    }
  }

  for (const debt of input.debts) {
    for (const inst of debt.installments) {
      if (inst.dueDate < monthStart || inst.dueDate > monthEnd) {
        continue;
      }
      const status: BillStatus =
        inst.paidBy !== null ? 'paid' : inst.dueDate < input.today ? 'overdue' : 'upcoming';
      bills.push({
        id: `inst:${inst.id}`,
        kind: 'installment',
        title: debtTitle(debt),
        subtitle: debt.tenor > 1 ? `Installment ${inst.number} of ${debt.tenor}` : 'Debt repayment',
        date: inst.dueDate,
        amount: inst.amount,
        currency: debt.currency,
        status,
      });
    }
  }

  bills.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

  const activeBills = bills.filter((b) => b.status !== 'paused');
  const paidBills = activeBills.filter((b) => b.status === 'paid');
  const remainingBills = activeBills.filter((b) => b.status !== 'paid');
  const overdueCount = activeBills.filter((b) => b.status === 'overdue').length;

  return {
    monthKey: input.monthKey,
    label,
    prevMonthKey,
    nextMonthKey,
    bills,
    summary: {
      totalByCurrency: sumCurrencies(activeBills),
      paidByCurrency: sumCurrencies(paidBills),
      remainingByCurrency: sumCurrencies(remainingBills),
      overdueCount,
    },
  };
};
