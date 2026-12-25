import { describe, expect, it } from 'vitest';

import { accountPresets } from '../account/account-presets';
import { defaultDueDate, installmentDueDates, lenderPresets } from './debt-terms';
import type { LenderKind } from './debt-terms';

const names = (kind: LenderKind) =>
  lenderPresets.filter((preset) => preset.kind === kind).map((preset) => preset.name);
const accounts = (icon: string) =>
  accountPresets.filter((preset) => preset.icon === icon).map((preset) => preset.name);

describe('Debt terms', () => {
  it('offers the banks and e-wallets of the Account list, paylater Lenders and Others', () => {
    expect(names('bank')).toEqual(accounts('bank'));
    expect(names('e-wallet')).toEqual(accounts('phone'));
    expect(names('paylater')).toEqual(['Kredivo', 'Akulaku', 'Indodana']);
    expect(names('other')).toEqual(['Others']);
  });

  it('is due on the same day of the next month by default', () => {
    expect(defaultDueDate('2026-12-25')).toBe('2027-01-25');
    expect(defaultDueDate('2027-01-31')).toBe('2027-02-28');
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
