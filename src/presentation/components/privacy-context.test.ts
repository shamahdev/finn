import { describe, expect, it } from 'vitest';

import { maskAccountNumberDisplay } from './privacy-mask';

describe('maskAccountNumberDisplay', () => {
  it('masks a long account number with spaces to its last 4 digits', () => {
    expect(maskAccountNumberDisplay('1234 5678 9012')).toBe('•••• 9012');
  });

  it('masks a compact account number to its last 4 digits', () => {
    expect(maskAccountNumberDisplay('8800123456')).toBe('•••• 3456');
  });

  it('prefixes a short account number of 4 or fewer characters', () => {
    expect(maskAccountNumberDisplay('4821')).toBe('•••• 4821');
  });
});
