import { Data, Schema } from 'effect';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { IsoDate } from '../exchange-rate/exchange-rate';
import { MinorUnits } from '../money/money';
import { UserId } from '../user/user';

export const TransactionId = Schema.String.pipe(Schema.brand('TransactionId'));
export type TransactionId = typeof TransactionId.Type;

export const TransactionNote = Schema.Trim.check(
  Schema.isMaxLength(200, { message: 'Use at most 200 characters.' }),
);

const base = {
  id: TransactionId,
  userId: UserId,
  date: IsoDate,
  accountId: AccountId,
  note: Schema.String,
};

// Where a scheduled Transaction came from: the schedule and the due date it
// was posted for, which a schedule posts at most once.
export const Posting = Schema.Struct({
  source: Schema.Literals(['subscription', 'salary']),
  sourceId: Schema.String,
  scheduledFor: IsoDate,
});
export type Posting = typeof Posting.Type;

// An Expense or Income. A Transfer fee is an Expense that points at its Transfer.
export const CategorizedTransaction = Schema.Struct({
  ...base,
  kind: Schema.Literals(['expense', 'income']),
  amount: MinorUnits,
  categoryId: CategoryId,
  transferId: Schema.NullOr(TransactionId),
  posting: Schema.optional(Schema.NullOr(Posting)),
  // Whether Finn recorded it, rather than the User: a Subscription, a Salary, a
  // Transfer fee, a Debt payment or a loan's disbursement.
  generated: Schema.Boolean,
});

// Moves `amount` out of accountId and `toAmount` into toAccountId, each in
// its own Account's currency.
export const Transfer = Schema.Struct({
  ...base,
  kind: Schema.Literal('transfer'),
  amount: MinorUnits,
  toAccountId: AccountId,
  toAmount: MinorUnits,
});

// `amount` is signed: the change it makes to the Balance.
export const Adjustment = Schema.Struct({
  ...base,
  kind: Schema.Literal('adjustment'),
  amount: MinorUnits,
});

export const Transaction = Schema.Union([CategorizedTransaction, Transfer, Adjustment]);
export type Transaction = typeof Transaction.Type;
export type TransactionKind = Transaction['kind'];

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;
export type NewTransaction = WithoutId<Transaction>;

export type BalanceEffect = { readonly accountId: AccountId; readonly amount: number };

export const balanceEffects = (transaction: NewTransaction): ReadonlyArray<BalanceEffect> => {
  switch (transaction.kind) {
    case 'expense':
      return [{ accountId: transaction.accountId, amount: -transaction.amount }];
    case 'income':
    case 'adjustment':
      return [{ accountId: transaction.accountId, amount: transaction.amount }];
    case 'transfer':
      return [
        { accountId: transaction.accountId, amount: -transaction.amount },
        { accountId: transaction.toAccountId, amount: transaction.toAmount },
      ];
  }
};

export const totalsByAccount = (transactions: Iterable<NewTransaction>) => {
  const totals = new Map<AccountId, number>();
  for (const transaction of transactions) {
    for (const { accountId, amount } of balanceEffects(transaction)) {
      totals.set(accountId, (totals.get(accountId) ?? 0) + amount);
    }
  }
  return totals;
};

export class TransactionNotFound extends Data.TaggedError('TransactionNotFound') {
  override get message() {
    return 'That Transaction no longer exists.';
  }
}

export class InvalidTransaction extends Data.TaggedError('InvalidTransaction')<{
  readonly reason: string;
}> {
  override get message() {
    return this.reason;
  }
}
