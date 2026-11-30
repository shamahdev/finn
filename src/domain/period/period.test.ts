import { describe, expect, it } from 'vitest';

import { periodNamed, periodOf, shiftPeriod, todayIn } from './period';

describe('Period', () => {
  it('runs from 25 January to 24 February, named February, with start day 25', () => {
    expect(periodOf('2026-01-25', 25)).toEqual({
      key: '2026-02',
      start: '2026-01-25',
      end: '2026-02-24',
    });
    expect(periodOf('2026-02-24', 25).key).toBe('2026-02');
    expect(periodOf('2026-02-25', 25).key).toBe('2026-03');
    expect(periodNamed('2026-02', 25)).toEqual(periodOf('2026-02-10', 25));
  });

  it("puts February's boundary on its last day with start day 31", () => {
    expect(periodOf('2026-02-10', 31)).toEqual({
      key: '2026-02',
      start: '2026-01-31',
      end: '2026-02-27',
    });
    expect(periodOf('2026-02-28', 31)).toEqual({
      key: '2026-03',
      start: '2026-02-28',
      end: '2026-03-30',
    });
    expect(periodOf('2028-02-29', 31).start).toBe('2028-02-29');
  });

  it('is the calendar month with start day 1', () => {
    expect(periodOf('2026-12-31', 1)).toEqual({
      key: '2026-12',
      start: '2026-12-01',
      end: '2026-12-31',
    });
  });

  it('crosses a year end', () => {
    expect(periodOf('2026-12-28', 25)).toEqual({
      key: '2027-01',
      start: '2026-12-25',
      end: '2027-01-24',
    });
    expect(shiftPeriod(periodNamed('2027-01', 25), -1, 25).key).toBe('2026-12');
    expect(shiftPeriod(periodNamed('2026-12', 25), 1, 25).key).toBe('2027-01');
  });

  it('reads today in Jakarta', () => {
    expect(todayIn('Asia/Jakarta', new Date('2026-11-30T17:30:00Z'))).toBe('2026-12-01');
  });
});
