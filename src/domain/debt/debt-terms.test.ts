import { describe, expect, it } from 'vitest';

import { feeAmount, installmentAmount, installmentDueDates } from './debt-terms';

describe('Debt terms', () => {
  it('works out the installment from principal, flat rate, tenor and monthly fee', () => {
    // Rp3.000.000 over 6 months at 2.95% a month, plus a Rp5.000 monthly fee:
    // interest 3.000.000 × 0.0295 × 6 = 531.000; (3.000.000 + 531.000) ÷ 6 = 588.500.
    expect(
      installmentAmount({
        principal: 3_000_000,
        monthlyRateBasisPoints: 295,
        tenor: 6,
        monthlyFee: 5000,
      }),
    ).toBe(593_500);
    // A one-time Debt at 0% is repaid in full.
    expect(
      installmentAmount({ principal: 750_000, monthlyRateBasisPoints: 0, tenor: 1, monthlyFee: 0 }),
    ).toBe(750_000);
    expect(feeAmount({ kind: 'percent', basisPoints: 100 }, 3_000_000)).toBe(30_000);
  });

  it('puts installments on the due day after the start, clamped to short months', () => {
    expect(installmentDueDates('2026-11-30', 5, 3)).toEqual([
      '2026-12-05',
      '2027-01-05',
      '2027-02-05',
    ]);
    expect(installmentDueDates('2026-12-10', 31, 3)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
    ]);
  });
});
