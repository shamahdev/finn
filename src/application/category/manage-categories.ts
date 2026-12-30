import { Effect, Option } from 'effect';

import {
  CategoryHasSubcategories,
  CategoryNotFound,
  InvalidParentCategory,
  InvalidReplacement,
  ReplacementRequired,
  SystemCategoryLocked,
  systemCategoriesFor,
} from '../../domain/category/category';
import type { CategoryId, CategoryKind } from '../../domain/category/category';
import type { UserId } from '../../domain/user/user';
import { SubscriptionRepository } from '../subscription/subscription-repository';
import { TemplateRepository } from '../template/template-repository';
import { TransactionRepository } from '../transaction/transaction-repository';
import { CategoryRepository } from './category-repository';

const findOwned = Effect.fn('findOwnedCategory')(function* (userId: UserId, id: CategoryId) {
  const categories = yield* CategoryRepository;
  const found = yield* categories.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new CategoryNotFound()),
    onSome: Effect.succeed,
  });
});

const findCustom = Effect.fn('findCustomCategory')(function* (userId: UserId, id: CategoryId) {
  const category = yield* findOwned(userId, id);
  if (category.system) {
    return yield* Effect.fail(new SystemCategoryLocked());
  }
  return category;
});

const validateParent = Effect.fn('validateParentCategory')(function* (
  userId: UserId,
  parentId: CategoryId,
  kind: CategoryKind,
  selfId?: CategoryId,
) {
  if (selfId !== undefined && parentId === selfId) {
    return yield* Effect.fail(new InvalidParentCategory());
  }
  const parent = yield* findOwned(userId, parentId).pipe(
    Effect.catchTag('CategoryNotFound', () => Effect.fail(new InvalidParentCategory())),
  );
  if (parent.parentId !== null || parent.kind !== kind) {
    return yield* Effect.fail(new InvalidParentCategory());
  }
  return parent;
});

const requiredSystemCategories = new Set([
  'expense:Admin Fees',
  'expense:Debt Payment',
  'expense:Uncategorized',
  'income:Salary',
  'income:Loan Disbursement',
  'income:Other',
]);

export const listCategories = Effect.fn('listCategories')(function* (userId: UserId) {
  const categories = yield* CategoryRepository;
  const existing = yield* categories.listFor(userId);
  const missing = systemCategoriesFor(userId).filter((cat) => {
    const isRequired = requiredSystemCategories.has(`${cat.kind}:${cat.name}`);
    return !existing.some(
      (c) =>
        c.parentId === null &&
        c.kind === cat.kind &&
        (isRequired
          ? c.system && c.name === cat.name
          : c.name.toLowerCase() === cat.name.toLowerCase()),
    );
  });
  if (missing.length === 0) {
    return existing;
  }
  yield* categories.addAll(missing);
  return yield* categories.listFor(userId);
});

export const addCategory = Effect.fn('addCategory')(function* (
  userId: UserId,
  input: {
    readonly name: string;
    readonly kind: CategoryKind;
    readonly parentId?: CategoryId | null;
  },
) {
  const categories = yield* CategoryRepository;
  const parentId = input.parentId ?? null;
  if (parentId !== null) {
    yield* validateParent(userId, parentId, input.kind);
  }
  return yield* categories.add({
    userId,
    parentId,
    name: input.name,
    kind: input.kind,
    system: false,
  });
});

export const renameCategory = Effect.fn('renameCategory')(function* (
  userId: UserId,
  id: CategoryId,
  name: string,
) {
  const categories = yield* CategoryRepository;
  const category = yield* findCustom(userId, id);
  yield* categories.update({ ...category, name });
});

export const moveCategory = Effect.fn('moveCategory')(function* (
  userId: UserId,
  id: CategoryId,
  parentId: CategoryId | null,
) {
  const categories = yield* CategoryRepository;
  const category = yield* findCustom(userId, id);
  if (parentId !== null) {
    const childCount = yield* categories.countChildren(category.id);
    if (childCount > 0) {
      return yield* Effect.fail(new CategoryHasSubcategories());
    }
    yield* validateParent(userId, parentId, category.kind, category.id);
  }
  yield* categories.update({ ...category, parentId });
});

export const setCategoryHidden = Effect.fn('setCategoryHidden')(function* (
  userId: UserId,
  id: CategoryId,
  hidden: boolean,
) {
  const categories = yield* CategoryRepository;
  const category = yield* findOwned(userId, id);
  yield* categories.update({ ...category, hidden });
});

export const deleteCategory = Effect.fn('deleteCategory')(function* (
  userId: UserId,
  id: CategoryId,
  replacementId: Option.Option<CategoryId>,
) {
  const categories = yield* CategoryRepository;
  const transactions = yield* TransactionRepository;
  const subscriptions = yield* SubscriptionRepository;
  const templates = yield* TemplateRepository;
  const category = yield* findCustom(userId, id);
  const childCount = yield* categories.countChildren(category.id);
  if (childCount > 0) {
    return yield* Effect.fail(new CategoryHasSubcategories());
  }
  const transactionCount =
    (yield* transactions.countInCategory(category.id)) +
    (yield* subscriptions.countInCategory(category.id)) +
    (yield* templates.countInCategory(category.id));

  if (transactionCount > 0) {
    if (Option.isNone(replacementId)) {
      return yield* Effect.fail(new ReplacementRequired({ transactionCount }));
    }
    const replacement = yield* findOwned(userId, replacementId.value).pipe(
      Effect.catchTag('CategoryNotFound', () => Effect.fail(new InvalidReplacement())),
    );
    if (replacement.id === category.id || replacement.kind !== category.kind) {
      return yield* Effect.fail(new InvalidReplacement());
    }
    yield* transactions.moveToCategory(category.id, replacement.id);
    yield* subscriptions.moveToCategory(category.id, replacement.id);
    yield* templates.moveToCategory(category.id, replacement.id);
  }

  yield* categories.remove(category);
});

export const findSystemCategory = Effect.fn('findSystemCategory')(function* (
  userId: UserId,
  name: string,
  kind: CategoryKind,
) {
  const categories = yield* CategoryRepository;
  const found = (yield* categories.listFor(userId)).find(
    (c) => c.system && c.kind === kind && c.name === name,
  );
  return yield* found ? Effect.succeed(found) : Effect.fail(new CategoryNotFound());
});
