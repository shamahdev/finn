import { expect, it } from 'vitest';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { UserId } from '../user/user';
import { netByCurrency } from './period-summary';
import { TransactionId } from './transaction';

const idr = AccountId.make('acc-idr');
const usd = AccountId.make('acc-usd');

const common = (id: string) => ({
  id: TransactionId.make(id),
  userId: UserId.make('user-1'),
  date: '2026-12-30',
  note: '',
});
const categorized = (
  id: string,
  kind: 'expense' | 'income',
  accountId: AccountId,
  amount: number,
) => ({
  ...common(id),
  kind,
  accountId,
  amount,
  categoryId: CategoryId.make('cat'),
  transferId: null,
  generated: false,
});

it('subtracts expenses from income per currency and leaves out money that only moved', () => {
  const net = netByCurrency(
    [
      categorized('1', 'expense', idr, 25_000),
      categorized('2', 'income', idr, 100_000),
      categorized('3', 'expense', usd, 300),
      {
        ...common('4'),
        kind: 'transfer',
        accountId: idr,
        amount: 900,
        toAccountId: usd,
        toAmount: 900,
      },
      { ...common('5'), kind: 'adjustment', accountId: idr, amount: -7 },
    ],
    (accountId) => (accountId === usd ? 'USD' : 'IDR'),
  );
  expect(net).toEqual([
    ['IDR', 75_000],
    ['USD', -300],
  ]);
});
