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
// Lenders. "Others" stands for anyone else.
export const lenderPresets: ReadonlyArray<LenderPreset> = [
  ...accountPresets.flatMap(({ id, name, icon, color }): ReadonlyArray<LenderPreset> =>
    icon === 'bank' || icon === 'phone'
      ? [{ id, name, color, kind: icon === 'bank' ? 'bank' : 'e-wallet' }]
      : [],
  ),
  { id: 'spaylater', name: 'SPayLater', kind: 'paylater', color: '#ee4d2d' },
  { id: 'gopaylater', name: 'GoPayLater', kind: 'paylater', color: '#00aed6' },
  { id: 'kredivo', name: 'Kredivo', kind: 'paylater', color: '#f15a22' },
  { id: otherLenderId, name: 'Others', kind: 'other', color: '#475569' },
];

export const lenderPreset = (id: string) => lenderPresets.find((preset) => preset.id === id);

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
