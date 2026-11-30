import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { Category, CategoryId, NewCategory } from '../../domain/category/category';
import type { UserId } from '../../domain/user/user';

export class CategoryRepository extends Context.Service<
  CategoryRepository,
  {
    readonly addAll: (categories: ReadonlyArray<NewCategory>) => Effect.Effect<void>;
    readonly add: (category: NewCategory) => Effect.Effect<Category>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Category>>;
    readonly find: (userId: UserId, id: CategoryId) => Effect.Effect<Option.Option<Category>>;
    readonly update: (category: Category) => Effect.Effect<void>;
    readonly remove: (category: Category) => Effect.Effect<void>;
    readonly countTransactions: (category: Category) => Effect.Effect<number>;
    readonly moveTransactions: (from: Category, to: Category) => Effect.Effect<void>;
  }
>()('CategoryRepository') {}
