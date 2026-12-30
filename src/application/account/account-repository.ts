import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { Account, AccountId, NewAccount } from '../../domain/account/account';
import type { UserId } from '../../domain/user/user';

export class AccountRepository extends Context.Service<
  AccountRepository,
  {
    readonly add: (account: NewAccount) => Effect.Effect<Account>;
    readonly addIfAbsent: (account: Account) => Effect.Effect<void>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Account>>;
    readonly find: (userId: UserId, id: AccountId) => Effect.Effect<Option.Option<Account>>;
    readonly update: (account: Account) => Effect.Effect<void>;
    readonly reorder: (userId: UserId, orderedIds: ReadonlyArray<AccountId>) => Effect.Effect<void>;
    readonly clearDefaults: (
      userId: UserId,
      defaults: { readonly expense?: boolean; readonly income?: boolean },
    ) => Effect.Effect<void>;
    readonly remove: (account: Account) => Effect.Effect<void>;
  }
>()('AccountRepository') {}
