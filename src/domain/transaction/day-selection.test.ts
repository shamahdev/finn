import { describe, expect, it } from 'vitest';

import { dragDays } from './day-selection';

describe('dragDays', () => {
  it('adds every day between the two ends, in either direction', () => {
    const days = ['2027-01-30', '2027-01-31', '2027-02-01'];
    expect(dragDays([], '2027-01-30', '2027-02-01')).toEqual(days);
    expect(dragDays([], '2027-02-01', '2027-01-30')).toEqual(days);
  });

  it('keeps earlier picks, and adds one day for a tap', () => {
    expect(dragDays(['2027-01-05'], '2027-01-02', '2027-01-02')).toEqual([
      '2027-01-02',
      '2027-01-05',
    ]);
  });

  it('removes days when the drag starts on a picked one', () => {
    const picked = ['2027-01-01', '2027-01-02', '2027-01-04'];
    expect(dragDays(picked, '2027-01-02', '2027-01-04')).toEqual(['2027-01-01']);
  });
});
