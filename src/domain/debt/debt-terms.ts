// Plain Debt arithmetic and Lender presets, with no Effect import, so the
// client can pre-fill the form (ADR 0004).

import { isoDate } from '../period/period';
import type { IsoDate } from '../period/period';

// A percentage is in basis points: 295 is 2.95%.
export type Fee =
  | { readonly kind: 'percent'; readonly basisPoints: number }
  | { readonly kind: 'fixed'; readonly amount: number };

export type LenderKind = 'bank' | 'paylater' | 'person';

export type LenderPreset = {
  readonly id: string;
  readonly name: string;
  readonly kind: LenderKind;
  readonly color: string;
  // Flat interest per month on the principal.
  readonly monthlyRateBasisPoints: number;
  readonly adminFee: Fee;
  readonly monthlyFee: number;
  readonly tenors: ReadonlyArray<number>;
};

// Starting values for the form. Lenders change their terms often, so the
// User checks and edits them when creating a Debt.
export const lenderPresets: ReadonlyArray<LenderPreset> = [
  {
    id: 'kta',
    name: 'Bank (KTA)',
    kind: 'bank',
    color: '#1d4ed8',
    monthlyRateBasisPoints: 100,
    adminFee: { kind: 'percent', basisPoints: 100 },
    monthlyFee: 0,
    tenors: [12, 24, 36, 48, 60],
  },
  {
    id: 'spaylater',
    name: 'SPayLater',
    kind: 'paylater',
    color: '#ee4d2d',
    monthlyRateBasisPoints: 295,
    adminFee: { kind: 'percent', basisPoints: 100 },
    monthlyFee: 0,
    tenors: [1, 3, 6, 12],
  },
  {
    id: 'gopaylater',
    name: 'GoPayLater',
    kind: 'paylater',
    color: '#00aed6',
    monthlyRateBasisPoints: 250,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [1, 3, 6, 12],
  },
  {
    id: 'kredivo',
    name: 'Kredivo',
    kind: 'paylater',
    color: '#f15a22',
    monthlyRateBasisPoints: 260,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [1, 3, 6, 12],
  },
  {
    id: 'akulaku',
    name: 'Akulaku',
    kind: 'paylater',
    color: '#e4002b',
    monthlyRateBasisPoints: 250,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [1, 2, 3, 6, 9, 12],
  },
  {
    id: 'atome',
    name: 'Atome',
    kind: 'paylater',
    color: '#f0ff5a',
    monthlyRateBasisPoints: 0,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [3, 6, 12],
  },
  {
    id: 'indodana',
    name: 'Indodana',
    kind: 'paylater',
    color: '#00a1e4',
    monthlyRateBasisPoints: 299,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [1, 3, 6, 12],
  },
  {
    id: 'person',
    name: 'Family or friend',
    kind: 'person',
    color: '#475569',
    monthlyRateBasisPoints: 0,
    adminFee: { kind: 'fixed', amount: 0 },
    monthlyFee: 0,
    tenors: [1, 3, 6, 12],
  },
];

export const lenderPreset = (id: string) => lenderPresets.find((preset) => preset.id === id);

export const feeAmount = (fee: Fee, principal: number) =>
  fee.kind === 'fixed' ? fee.amount : Math.round((principal * fee.basisPoints) / 10_000);

// (principal + principal × rate × tenor) ÷ tenor + monthly fee, rounded to
// the minor unit.
export const installmentAmount = (terms: {
  readonly principal: number;
  readonly monthlyRateBasisPoints: number;
  readonly tenor: number;
  readonly monthlyFee: number;
}) =>
  Math.round(
    (terms.principal + (terms.principal * terms.monthlyRateBasisPoints * terms.tenor) / 10_000) /
      terms.tenor,
  ) + terms.monthlyFee;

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
