import { describe, expect, it } from 'vitest';

import { formatMoney, formatMoneyTyping, parseMoneyText, splitMoneyParts } from './amounts';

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

// `|` marks the caret.
const type = (marked: string, currency: 'IDR' | 'USD', deletingBack = false) => {
  const caret = marked.indexOf('|');
  const next = formatMoneyTyping(marked.replace('|', ''), caret, currency, deletingBack);
  return `${next.text.slice(0, next.caret)}|${next.text.slice(next.caret)}`.replaceAll(/\s/g, ' ');
};

describe('formatMoneyTyping', () => {
  it('groups thousands and keeps the caret beside the digit it followed', () => {
    expect(type('4|', 'IDR')).toBe('Rp 4|');
    expect(type('Rp 470.0201|', 'IDR')).toBe('Rp 4.700.201|');
    expect(type('Rp 4|70.020', 'IDR')).toBe('Rp 4|70.020');
    expect(type('Rp 49|70.020', 'IDR')).toBe('Rp 4.9|70.020');
  });

  it('lets Backspace pass a separator and clear the field', () => {
    expect(type('Rp 470|020', 'IDR', true)).toBe('Rp 470|.020');
    expect(type('Rp |', 'IDR', true)).toBe('|');
  });

  it('keeps typed cents in USD and drops pasted cents in IDR', () => {
    expect(type('$1234.|', 'USD')).toBe('$1,234.|');
    expect(type('$1,234.567|', 'USD')).toBe('$1,234.56|');
    expect(type('470.020,00|', 'IDR')).toBe('Rp 470.020|');
  });

  it('keeps a minus sign', () => {
    expect(type('-|', 'IDR')).toBe('-|');
    expect(type('-5000|', 'IDR')).toBe('-Rp 5.000|');
  });
});

describe('parseMoneyText', () => {
  it('reads formatted text back into minor units', () => {
    expect(parseMoneyText(formatMoney(12_500_000, 'IDR'), 'IDR')).toBe(12_500_000);
    expect(parseMoneyText(formatMoney(125_050, 'USD'), 'USD')).toBe(125_050);
  });

  it('reads cents that are still being typed', () => {
    expect(parseMoneyText('$1,234.', 'USD')).toBe(123_400);
    expect(parseMoneyText('$1,234.5', 'USD')).toBe(123_450);
  });

  it('has no amount without a digit', () => {
    expect(parseMoneyText('', 'IDR')).toBe(null);
    expect(parseMoneyText('$', 'USD')).toBe(null);
  });
});
