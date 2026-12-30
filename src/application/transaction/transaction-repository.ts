import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import type { CategoryId } from '../../domain/category/category';
import type {
  NewTransaction,
  Transaction,
  TransactionId,
} from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';

export class TransactionRepository extends Context.Service<
  TransactionRepository,
  {
    readonly add: (transaction: NewTransaction) => Effect.Effect<Transaction>;
    // Adds every Transaction, or none.
    readonly addAll: (transactions: ReadonlyArray<NewTransaction>) => Effect.Effect<void>;
    // Adds a scheduled Transaction unless its schedule already posted that due
    // date. Returns whether it added one.
    readonly addPosting: (transaction: NewTransaction) => Effect.Effect<boolean>;
    readonly update: (transaction: Transaction) => Effect.Effect<void>;
    readonly remove: (transaction: Transaction) => Effect.Effect<void>;
    readonly find: (userId: UserId, id: TransactionId) => Effect.Effect<Option.Option<Transaction>>;
    readonly feeOf: (transfer: Transaction) => Effect.Effect<Option.Option<Transaction>>;
    // Transactions dated from `from` to `to`, both inclusive, newest first.
    readonly listBetween: (
      userId: UserId,
      from: string,
      to: string,
    ) => Effect.Effect<ReadonlyArray<Transaction>>;
    // Every Transaction that moves money in or out of the Account.
    readonly listForAccount: (accountId: AccountId) => Effect.Effect<ReadonlyArray<Transaction>>;
    // The net effect of each Account's Transactions, as `totalsByAccount` defines it.
    readonly totalsByAccount: (userId: UserId) => Effect.Effect<ReadonlyMap<AccountId, number>>;
    // Categories of the Transactions the User recorded since `from`, most used
    // first. Scheduled postings and Transfer fees do not count.
    readonly categoriesByUse: (
      userId: UserId,
      from: string,
    ) => Effect.Effect<ReadonlyArray<CategoryId>>;
    readonly countInCategory: (categoryId: CategoryId) => Effect.Effect<number>;
    readonly moveToCategory: (from: CategoryId, to: CategoryId) => Effect.Effect<void>;
  }
>()('TransactionRepository') {}
