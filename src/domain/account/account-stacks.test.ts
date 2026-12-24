import { describe, expect, it } from 'vitest';

import { stackAccounts } from './account-stacks';

describe('stackAccounts', () => {
  it('stacks Accounts at the same bank and leaves custom ones apart', () => {
    const stacks = stackAccounts([
      { id: 'payroll', preset: 'bca' },
      { id: 'fund', preset: null },
      { id: 'cash', preset: 'cash' },
      { id: 'savings', preset: 'bca' },
      { id: 'gifts', preset: null },
    ]);
    expect(stacks.map((stack) => stack.accounts.map((a) => a.id))).toEqual([
      ['payroll', 'savings'],
      ['fund'],
      ['cash'],
      ['gifts'],
    ]);
  });
});
