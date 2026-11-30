import { describe, expect, it } from 'vitest';

import { fridayBeforeWeekend, nextOccurrence, occurrence, occurrencesBetween } from './recurrence';

const monthly = { unit: 'month', every: 1 } as const;

describe('recurrence', () => {
  it('puts a monthly date on the 31st on the last day of shorter months', () => {
    const schedule = { start: '2026-01-31', frequency: monthly, end: null };

    expect(occurrencesBetween(schedule, '2026-01-01', '2026-05-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
    expect(occurrence('2028-01-31', monthly, 1)).toBe('2028-02-29');
  });

  it('steps by days, weeks and years, and stops at the end date', () => {
    expect(
      occurrencesBetween(
        { start: '2026-11-01', frequency: { unit: 'day', every: 10 }, end: null },
        '2026-11-05',
        '2026-12-01',
      ),
    ).toEqual(['2026-11-11', '2026-11-21', '2026-12-01']);
    expect(
      occurrencesBetween(
        { start: '2026-11-02', frequency: { unit: 'week', every: 2 }, end: '2026-12-01' },
        '2026-11-01',
        '2027-01-31',
      ),
    ).toEqual(['2026-11-02', '2026-11-16', '2026-11-30']);
    expect(occurrence('2024-02-29', { unit: 'year', every: 1 }, 1)).toBe('2025-02-28');
  });

  it('finds the next due date after a day', () => {
    const schedule = { start: '2026-01-15', frequency: monthly, end: null };
    expect(nextOccurrence(schedule, '2026-11-15')).toBe('2026-12-15');
    expect(nextOccurrence({ ...schedule, end: '2026-11-30' }, '2026-11-15')).toBeNull();
  });

  it('moves a Saturday or Sunday to the Friday before', () => {
    expect(fridayBeforeWeekend('2026-11-28')).toBe('2026-11-27');
    expect(fridayBeforeWeekend('2026-11-29')).toBe('2026-11-27');
    expect(fridayBeforeWeekend('2026-11-30')).toBe('2026-11-30');
  });

  it('finds dates years after the start', () => {
    const daily = { start: '2020-01-01', frequency: { unit: 'day', every: 1 }, end: null } as const;
    expect(occurrencesBetween(daily, '2026-11-29', '2026-11-30')).toEqual([
      '2026-11-29',
      '2026-11-30',
    ]);
  });
});
