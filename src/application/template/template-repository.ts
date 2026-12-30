import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { CategoryId } from '../../domain/category/category';
import type { NewTemplate, Template, TemplateId } from '../../domain/template/template';
import type { UserId } from '../../domain/user/user';

export class TemplateRepository extends Context.Service<
  TemplateRepository,
  {
    readonly add: (template: NewTemplate) => Effect.Effect<Template>;
    readonly update: (template: Template) => Effect.Effect<void>;
    readonly remove: (template: Template) => Effect.Effect<void>;
    readonly find: (userId: UserId, id: TemplateId) => Effect.Effect<Option.Option<Template>>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Template>>;
    readonly countInCategory: (categoryId: CategoryId) => Effect.Effect<number>;
    readonly moveToCategory: (from: CategoryId, to: CategoryId) => Effect.Effect<void>;
  }
>()('TemplateRepository') {}
