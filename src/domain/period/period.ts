// Plain date arithmetic on YYYY-MM-DD strings, with no Effect import, so the
// client can name Periods too (ADR 0004). All dates are calendar dates in UTC.

export type IsoDate = string;

export type Period = {
  // The year and month the Period ends in, as YYYY-MM. It names the Period.
  readonly key: string;
  readonly start: IsoDate;
  readonly end: IsoDate;
};

const pad = (value: number) => String(value).padStart(2, '0');

export const isoDate = (year: number, month: number, day: number): IsoDate => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

const parts = (date: IsoDate) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
};

const lastDayOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

// The day a Period starts in a month: the start day, or the month's last day
// when the month is shorter.
const startIn = (year: number, month: number, startDay: number) =>
  isoDate(year, month, Math.min(startDay, lastDayOf(year, month)));

const addDays = (date: IsoDate, days: number) => {
  const { year, month, day } = parts(date);
  return isoDate(year, month, day + days);
};

const periodStartingIn = (year: number, month: number, startDay: number): Period => {
  const start = startIn(year, month, startDay);
  const end = addDays(startIn(year, month + 1, startDay), -1);
  return { key: end.slice(0, 7), start, end };
};

export const periodOf = (date: IsoDate, startDay: number): Period => {
  const { year, month } = parts(date);
  return date >= startIn(year, month, startDay)
    ? periodStartingIn(year, month, startDay)
    : periodStartingIn(year, month - 1, startDay);
};

// The Period named by YYYY-MM: the one that ends in that month.
export const periodNamed = (key: string, startDay: number): Period => {
  const { year, month } = parts(`${key}-01`);
  const startingBefore = periodStartingIn(year, month - 1, startDay);
  return startingBefore.key === key ? startingBefore : periodStartingIn(year, month, startDay);
};

export const shiftPeriod = (period: Period, by: number, startDay: number): Period => {
  const { year, month } = parts(`${period.key}-01`);
  return periodNamed(isoDate(year, month + by, 1).slice(0, 7), startDay);
};

export const periodLabel = (period: Period) => {
  const { year, month } = parts(`${period.key}-01`);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

export const todayIn = (timeZone: string, now = new Date()): IsoDate =>
  new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(now);
