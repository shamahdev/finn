import { describe, expect, it } from 'vitest';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { UserId } from '../user/user';
import { TransactionId } from './transaction';
import type { Transaction } from './transaction';
import { computeSpendingComparison } from './period-summary';

const userId = UserId.make('user-1');
const idrAccount = AccountId.make('acc-idr');
const usdAccount = AccountId.make('acc-usd');
const food = CategoryId.make('cat-food');

const expense = (id: string, accountId: AccountId, amount: number, date: string): Transaction => ({
  id: TransactionId.make(id),
  userId,
  kind: 'expense',
  accountId,
  categoryId: food,
  amount,
  date,
  note: '',
  transferId: null,
  generated: false,
});

const income = (id: string, accountId: AccountId, amount: number, date: string): Transaction => ({
  id: TransactionId.make(id),
  userId,
  kind: 'income',
  accountId,
  categoryId: food,
  amount,
  date,
  note: '',
  transferId: null,
  generated: false,
});

const currencyOf = (accountId: AccountId) => (accountId === usdAccount ? 'USD' : 'IDR');

describe('computeSpendingComparison', () => {
  it('computes delta and percentage against previous period expenses only', () => {
    const result = computeSpendingComparison({
      currentTransactions: [
        expense('e-cur', idrAccount, 120_000, '2026-11-15'),
        income('i-cur', idrAccount, 5_000_000, '2026-11-01'),
      ],
      previousTransactions: [expense('e-prev', idrAccount, 100_000, '2026-10-15')],
      currencyOf,
      targetCurrency: 'IDR',
      rate: null,
    });

    expect(result).toEqual({
      current: 120_000,
      previous: 100_000,
      delta: 20_000,
      deltaPercent: 20,
      currency: 'IDR',
    });
  });

  it('returns null deltaPercent when previous period has no spending', () => {
    const result = computeSpendingComparison({
      currentTransactions: [expense('e-cur', idrAccount, 50_000, '2026-11-15')],
      previousTransactions: [],
      currencyOf,
      targetCurrency: 'IDR',
      rate: null,
    });

    expect(result).toEqual({
      current: 50_000,
      previous: 0,
      delta: 50_000,
      deltaPercent: null,
      currency: 'IDR',
    });
  });

  it('converts mixed currencies using the provided exchange rate', () => {
    const result = computeSpendingComparison({
      currentTransactions: [expense('e-usd', usdAccount, 1000, '2026-11-15')],
      previousTransactions: [expense('e-idr', idrAccount, 200_000, '2026-10-15')],
      currencyOf,
      targetCurrency: 'IDR',
      rate: { idrPerUsd: 16_000 },
    });

    expect(result).toEqual({
      current: 160_000,
      previous: 200_000,
      delta: -40_000,
      deltaPercent: -20,
      currency: 'IDR',
    });
  });

  it('returns null comparison when conversion is required without an exchange rate', () => {
    const result = computeSpendingComparison({
      currentTransactions: [expense('e-usd', usdAccount, 1000, '2026-11-15')],
      previousTransactions: [expense('e-idr', idrAccount, 200_000, '2026-10-15')],
      currencyOf,
      targetCurrency: 'IDR',
      rate: null,
    });

    expect(result).toEqual({
      current: null,
      previous: 200_000,
      delta: null,
      deltaPercent: null,
      currency: 'IDR',
    });
  });
});
