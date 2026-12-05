import { Context } from 'effect';
import type { Effect } from 'effect';

import type { BudgetEntry, NewBudgetEntry } from '../../domain/budget/budget';
import type { UserId } from '../../domain/user/user';

export class BudgetRepository extends Context.Service<
  BudgetRepository,
  {
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<BudgetEntry>>;
    readonly upsert: (entry: NewBudgetEntry) => Effect.Effect<BudgetEntry>;
  }
>()('BudgetRepository') {}
