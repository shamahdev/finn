import { createServerFn } from '@tanstack/solid-start';
import { Effect, Option, Schema } from 'effect';

import {
  addCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  setCategoryHidden,
} from '../../application/category/manage-categories';
import { CategoryId, CategoryKind, CategoryName } from '../../domain/category/category';
import { requireUserId } from '../server/current-user';
import { runUseCase } from '../server/run-use-case';

const AddInput = Schema.Struct({ name: CategoryName, kind: CategoryKind });
const RenameInput = Schema.Struct({ id: CategoryId, name: CategoryName });
const HiddenInput = Schema.Struct({ id: CategoryId, hidden: Schema.Boolean });
const DeleteInput = Schema.Struct({ id: CategoryId, replacementId: Schema.optional(CategoryId) });

export const getCategories = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId();
  const result = await runUseCase(listCategories(userId));
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.value;
});

export const createCategory = createServerFn({ method: 'POST' })
  .validator((input: typeof AddInput.Encoded) => Schema.decodeUnknownSync(AddInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addCategory(userId, data).pipe(Effect.as(undefined)));
  });

export const updateCategoryName = createServerFn({ method: 'POST' })
  .validator((input: typeof RenameInput.Encoded) => Schema.decodeUnknownSync(RenameInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(renameCategory(userId, data.id, data.name));
  });

export const updateCategoryHidden = createServerFn({ method: 'POST' })
  .validator((input: typeof HiddenInput.Encoded) => Schema.decodeUnknownSync(HiddenInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setCategoryHidden(userId, data.id, data.hidden));
  });

export const removeCategory = createServerFn({ method: 'POST' })
  .validator((input: typeof DeleteInput.Encoded) => Schema.decodeUnknownSync(DeleteInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteCategory(userId, data.id, Option.fromUndefinedOr(data.replacementId)));
  });
