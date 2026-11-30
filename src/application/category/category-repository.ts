import { Context } from 'effect';
import type { Effect } from 'effect';

import type { NewCategory } from '../../domain/category/category';

export class CategoryRepository extends Context.Service<
  CategoryRepository,
  {
    readonly addAll: (categories: ReadonlyArray<NewCategory>) => Effect.Effect<void>;
  }
>()('CategoryRepository') {}
