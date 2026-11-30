import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { Account, AccountId, NewAccount } from '../../domain/account/account';
import type { UserId } from '../../domain/user/user';

export class AccountRepository extends Context.Service<
  AccountRepository,
  {
    readonly add: (account: NewAccount) => Effect.Effect<Account>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Account>>;
    readonly find: (userId: UserId, id: AccountId) => Effect.Effect<Option.Option<Account>>;
    readonly update: (account: Account) => Effect.Effect<void>;
    readonly remove: (account: Account) => Effect.Effect<void>;
    // The net effect of each Account's Transactions, in its minor unit.
    readonly transactionTotals: (userId: UserId) => Effect.Effect<ReadonlyMap<AccountId, number>>;
    // Deletes the Account's own Transactions and turns each Transfer with another
    // Account into an Expense or Income on that Account.
    readonly removeTransactions: (account: Account) => Effect.Effect<void>;
  }
>()('AccountRepository') {}
