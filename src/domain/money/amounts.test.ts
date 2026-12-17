import { describe, expect, it } from 'vitest';

import { formatMoney, splitMoneyParts } from './amounts';

describe('splitMoneyParts', () => {
  it('separates currency prefix and integer digits for IDR', () => {
    const parts = splitMoneyParts(12_500_000, 'IDR');
    expect(parts.prefix + parts.main + parts.suffix).toBe(formatMoney(12_500_000, 'IDR'));
    expect(parts.prefix.trim()).toBe('Rp');
    expect(parts.main).toBe('12.500.000');
    expect(parts.suffix).toBe('');
  });

  it('separates currency prefix, integer digits, and decimal fraction for USD', () => {
    const parts = splitMoneyParts(125_050, 'USD');
    expect(parts.prefix + parts.main + parts.suffix).toBe(formatMoney(125_050, 'USD'));
    expect(parts.prefix).toBe('$');
    expect(parts.main).toBe('1,250');
    expect(parts.suffix).toBe('.50');
  });

  it('preserves negative sign in the prefix', () => {
    const parts = splitMoneyParts(-4250, 'USD');
    expect(parts.prefix + parts.main + parts.suffix).toBe(formatMoney(-4250, 'USD'));
    expect(parts.prefix).toBe('-$');
    expect(parts.main).toBe('42');
    expect(parts.suffix).toBe('.50');
  });
});
