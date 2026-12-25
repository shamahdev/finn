// Lender presets and Debt schedule arithmetic, with no Effect import, so the
// client can use them (ADR 0004).

import { accountPresets } from '../account/account-presets';
import { isoDate } from '../period/period';
import type { IsoDate } from '../period/period';

export type LenderKind = 'bank' | 'e-wallet' | 'paylater' | 'other';

export type LenderPreset = {
  readonly id: string;
  readonly name: string;
  readonly kind: LenderKind;
  readonly color: string;
};

export const otherLenderId = 'other';

// The banks and e-wallets a User can hold an Account with, plus the paylater
// Lenders that are neither. GoPayLater is owed to GoPay, and SPayLater to
// ShopeePay. "Others" stands for anyone else.
export const lenderPresets: ReadonlyArray<LenderPreset> = [
  ...accountPresets.flatMap(({ id, name, icon, color }): ReadonlyArray<LenderPreset> =>
    icon === 'bank' || icon === 'phone'
      ? [{ id, name, color, kind: icon === 'bank' ? 'bank' : 'e-wallet' }]
      : [],
  ),
  { id: 'kredivo', name: 'Kredivo', kind: 'paylater', color: '#f15a22' },
  { id: 'akulaku', name: 'Akulaku', kind: 'paylater', color: '#e11d1d' },
  { id: 'indodana', name: 'Indodana', kind: 'paylater', color: '#07b053' },
  { id: otherLenderId, name: 'Others', kind: 'other', color: '#475569' },
];

export const lenderPreset = (id: string) => lenderPresets.find((preset) => preset.id === id);

// What people call a bank's or e-wallet's own credit, for the Lender search.
export const lenderProducts = new Map([
  ['gopay', ['GoPayLater', 'GoPay Pinjam']],
  ['ovo', ['OVO PayLater', 'OvoPayLater']],
  ['shopeepay', ['SPayLater', 'SPinjam', 'SPayPinjam']],
]);

// Debts saved under these dropped presets now show the e-wallet behind them.
const mergedPresets = new Map([
  ['spaylater', 'shopeepay'],
  ['gopaylater', 'gopay'],
]);

export const storedLenderId = (id: string) =>
  lenderPreset(mergedPresets.get(id) ?? id)?.id ?? otherLenderId;

// What a Debt is called in lists and notes: its label, with the Lender after it.
export const debtTitle = (debt: { readonly name: string; readonly label: string | null }) =>
  debt.label === null ? debt.name : `${debt.label} (${debt.name})`;

const parts = (date: IsoDate) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
};

const dueIn = (year: number, month: number, dueDay: number) => {
  const target = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return isoDate(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(dueDay, lastDay));
};

// Installment due dates: the first falls on the due day after `start`, then one
// per month. A due day past a month's end falls on its last day.
export const installmentDueDates = (start: IsoDate, dueDay: number, tenor: number) => {
  const { year, month } = parts(start);
  const firstMonth = dueIn(year, month, dueDay) > start ? month : month + 1;
  return Array.from({ length: tenor }, (_, index) => dueIn(year, firstMonth + index, dueDay));
};

// The day of the month of `date`.
export const dayOfMonth = (date: IsoDate) => parts(date).day;

// Until the User says otherwise, a Debt is due a month after it was taken on.
export const defaultDueDate = (start: IsoDate) =>
  installmentDueDates(start, dayOfMonth(start), 1)[0] ?? start;
