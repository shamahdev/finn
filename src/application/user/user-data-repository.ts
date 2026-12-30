import { Context } from 'effect';
import type { Effect } from 'effect';

import type { UserId } from '../../domain/user/user';

export type UserDataCounts = {
  readonly accounts: number;
  readonly transactions: number;
  readonly budgets: number;
  readonly subscriptions: number;
  readonly salaries: number;
  readonly debts: number;
  readonly templates: number;
  readonly customCategories: number;
};

export class UserDataRepository extends Context.Service<
  UserDataRepository,
  {
    readonly counts: (userId: UserId) => Effect.Effect<UserDataCounts>;
    // All or nothing. Keeps only what the User signs in with.
    readonly clear: (userId: UserId) => Effect.Effect<void>;
  }
>()('UserDataRepository') {}
