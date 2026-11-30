import { describe, expect, it } from '@effect/vitest';
import { Effect, Option } from 'effect';

import type { Category } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  addCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  setCategoryHidden,
} from './manage-categories';

const userId = UserId.make('user-1');
const otherUserId = UserId.make('user-2');

const named = (categories: ReadonlyArray<Category>, name: string) => {
  const found = categories.find((c) => c.name === name);
  if (!found) {
    throw new Error(`No Category named ${name}`);
  }
  return found;
};

describe('Categories', () => {
  it.effect('refuses to rename or delete a System category', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const transport = named(repositories.categories, 'Transport');

      const renamed = yield* Effect.flip(renameCategory(userId, transport.id, 'Travel'));
      const deleted = yield* Effect.flip(deleteCategory(userId, transport.id, Option.none()));

      expect(renamed._tag).toBe('SystemCategoryLocked');
      expect(deleted._tag).toBe('SystemCategoryLocked');
      expect(named(repositories.categories, 'Transport').name).toBe('Transport');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('hides a System category and shows it again', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const gift = named(repositories.categories, 'Gift');

      yield* setCategoryHidden(userId, gift.id, true);
      expect(named(repositories.categories, 'Gift').hidden).toBe(true);

      yield* setCategoryHidden(userId, gift.id, false);
      expect(named(repositories.categories, 'Gift').hidden).toBe(false);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('adds, renames and deletes an unused custom Category', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const pets = yield* addCategory(userId, { name: 'Pets', kind: 'expense' });
      expect(pets).toMatchObject({ name: 'Pets', kind: 'expense', system: false, hidden: false });

      yield* renameCategory(userId, pets.id, 'Pet care');
      expect((yield* listCategories(userId)).map((c) => c.name)).toEqual(['Pet care']);

      yield* deleteCategory(userId, pets.id, Option.none());
      expect(yield* listCategories(userId)).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('moves the Transactions of a deleted custom Category to its replacement', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const pets = yield* addCategory(userId, { name: 'Pets', kind: 'expense' });
      const shopping = named(repositories.categories, 'Shopping');
      repositories.transactionCategories.push(pets.id, pets.id, shopping.id);

      const refused = yield* Effect.flip(deleteCategory(userId, pets.id, Option.none()));
      expect(refused).toMatchObject({ _tag: 'ReplacementRequired', transactionCount: 2 });

      yield* deleteCategory(userId, pets.id, Option.some(shopping.id));

      expect(repositories.transactionCategories).toEqual([shopping.id, shopping.id, shopping.id]);
      expect(repositories.categories.some((c) => c.id === pets.id)).toBe(false);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('refuses a replacement of the other kind, itself, or another User', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const pets = yield* addCategory(userId, { name: 'Pets', kind: 'expense' });
      const theirs = yield* addCategory(otherUserId, { name: 'Theirs', kind: 'expense' });
      repositories.transactionCategories.push(pets.id);

      for (const replacement of [named(repositories.categories, 'Bonus'), pets, theirs]) {
        const refused = yield* Effect.flip(
          deleteCategory(userId, pets.id, Option.some(replacement.id)),
        );
        expect(refused._tag).toBe('InvalidReplacement');
      }
      expect(repositories.transactionCategories).toEqual([pets.id]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect("cannot change another User's Category", () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const theirs = yield* addCategory(otherUserId, { name: 'Theirs', kind: 'income' });

      const refused = yield* Effect.flip(renameCategory(userId, theirs.id, 'Mine'));

      expect(refused._tag).toBe('CategoryNotFound');
    }).pipe(Effect.provide(repositories.layer));
  });
});
