// Plain date arithmetic for schedules (Subscriptions, Salaries), with no
// Effect import, so the client can show due dates too (ADR 0004).

import { isoDate } from '../period/period';
import type { IsoDate } from '../period/period';

export const frequencyUnits = ['day', 'week', 'month', 'year'] as const;
export type FrequencyUnit = (typeof frequencyUnits)[number];

export type Frequency = { readonly unit: FrequencyUnit; readonly every: number };

const parts = (date: IsoDate) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
};

const lastDayOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const dayNumber = (date: IsoDate) => {
  const { year, month, day } = parts(date);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

export const addDays = (date: IsoDate, days: number) => {
  const { year, month, day } = parts(date);
  return isoDate(year, month, day + days);
};

// The nth due date after `start` (n = 0 is `start`). Each date is computed
// from `start`, so a schedule on the 31st falls on the last day of a shorter
// month and returns to the 31st afterwards.
export const occurrence = (start: IsoDate, frequency: Frequency, n: number): IsoDate => {
  const { year, month, day } = parts(start);
  switch (frequency.unit) {
    case 'day':
      return addDays(start, n * frequency.every);
    case 'week':
      return addDays(start, n * frequency.every * 7);
    case 'month':
    case 'year': {
      const months = n * frequency.every * (frequency.unit === 'year' ? 12 : 1);
      const target = new Date(Date.UTC(year, month - 1 + months, 1));
      const targetYear = target.getUTCFullYear();
      const targetMonth = target.getUTCMonth() + 1;
      return isoDate(targetYear, targetMonth, Math.min(day, lastDayOf(targetYear, targetMonth)));
    }
  }
};

// A lower bound for the index of the first due date on or after `from`.
const firstIndexNear = (start: IsoDate, frequency: Frequency, from: IsoDate) => {
  if (from <= start) {
    return 0;
  }
  const days = dayNumber(from) - dayNumber(start);
  const unitDays = { day: 1, week: 7, month: 31, year: 366 }[frequency.unit];
  return Math.max(0, Math.floor(days / (unitDays * frequency.every)) - 1);
};

// Due dates from `from` to `to`, both inclusive, never past `end`.
export const occurrencesBetween = (
  schedule: {
    readonly start: IsoDate;
    readonly frequency: Frequency;
    readonly end: IsoDate | null;
  },
  from: IsoDate,
  to: IsoDate,
): ReadonlyArray<IsoDate> => {
  const last = schedule.end !== null && schedule.end < to ? schedule.end : to;
  const dates: Array<IsoDate> = [];
  for (let n = firstIndexNear(schedule.start, schedule.frequency, from); ; n++) {
    const date = occurrence(schedule.start, schedule.frequency, n);
    if (date > last) {
      return dates;
    }
    if (date >= from) {
      dates.push(date);
    }
  }
};

export const nextOccurrence = (
  schedule: {
    readonly start: IsoDate;
    readonly frequency: Frequency;
    readonly end: IsoDate | null;
  },
  after: IsoDate,
): IsoDate | null => {
  const from = addDays(after, 1);
  const [next] = occurrencesBetween(schedule, from, addDays(from, 366 * schedule.frequency.every));
  return next ?? null;
};

const dayOfWeek = (date: IsoDate) => new Date(`${date}T00:00:00Z`).getUTCDay();

// A Payday on a Saturday or Sunday moves to the Friday before.
export const fridayBeforeWeekend = (date: IsoDate) => {
  const day = dayOfWeek(date);
  return day === 6 ? addDays(date, -1) : day === 0 ? addDays(date, -2) : date;
};

export const describeFrequency = (frequency: Frequency) => {
  const names = { day: 'day', week: 'week', month: 'month', year: 'year' } as const;
  const adverbs = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' } as const;
  return frequency.every === 1
    ? adverbs[frequency.unit]
    : `Every ${frequency.every} ${names[frequency.unit]}s`;
};
