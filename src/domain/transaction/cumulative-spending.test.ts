import { expect, it } from 'vitest';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { UserId } from '../user/user';
import { cumulativeSpending } from './period-summary';
import { TransactionId } from './transaction';

const idr = AccountId.make('acc-idr');
const usd = AccountId.make('acc-usd');

const entry = (kind: 'expense' | 'income', accountId: AccountId, amount: number, date: string) => ({
  id: TransactionId.make(`${kind}-${date}-${amount}`),
  userId: UserId.make('user-1'),
  note: '',
  kind,
  accountId,
  amount,
  date,
  categoryId: CategoryId.make('cat'),
  transferId: null,
  generated: false,
});

const input = {
  start: '2026-11-29',
  end: '2026-12-02',
  currencyOf: (accountId: AccountId) => (accountId === usd ? 'USD' : 'IDR'),
  targetCurrency: 'IDR',
  rate: { idrPerUsd: 16_000 },
  transactions: [
    entry('expense', idr, 10_000, '2026-11-29'),
    entry('income', idr, 99_000, '2026-11-30'),
    entry('expense', usd, 200, '2026-12-01'),
    entry('expense', idr, 5000, '2026-12-01'),
    entry('expense', idr, 7000, '2026-12-03'),
  ],
} as const;

it('adds up expenses for each day between the dates, in one currency', () => {
  expect(cumulativeSpending(input)).toEqual([10_000, 10_000, 47_000, 47_000]);
});

it('is null when an expense cannot be converted', () => {
  expect(cumulativeSpending({ ...input, rate: null })).toBeNull();
});
