import { describe, expect, it } from '@effect/vitest';
import { Effect, Option } from 'effect';

import { systemCategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount, listAccounts, removeAccount } from '../account/manage-accounts';
import { addCategory, deleteCategory } from '../category/manage-categories';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  addTemplate,
  deleteTemplate,
  editTemplate,
  listTemplates,
  recordTemplate,
} from './manage-templates';

const userId = UserId.make('user-1');
const otherId = UserId.make('user-2');

const coffeeOn = Effect.fn(function* (owner: UserId) {
  yield* setUpNewUser(owner);
  const account = yield* addAccount(owner, {
    look: { preset: 'gopay' },
    currency: 'IDR',
    startingBalance: 100_000,
  });
  return {
    name: 'Coffee',
    kind: 'expense' as const,
    accountId: account.id,
    categoryId: systemCategoryId(owner, 'expense', 'Food & Drinks'),
    amount: 25_000,
    note: 'Kopi susu',
  };
});

describe('Templates', () => {
  it.effect('records one Expense on each chosen day', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const coffee = yield* coffeeOn(userId);
      const template = yield* addTemplate(userId, coffee);
      expect(repositories.transactions).toEqual([]);

      const dates = ['2027-01-04', '2027-01-06', '2027-01-04'];
      expect(yield* recordTemplate(userId, template.id, dates)).toEqual({ recorded: 2 });

      const { name: _, ...details } = coffee;
      expect(repositories.transactions).toMatchObject([
        { ...details, date: '2027-01-04', generated: false },
        { ...details, date: '2027-01-06', generated: false },
      ]);
      const accounts = yield* listAccounts(userId);
      expect(accounts.find((a) => a.id === coffee.accountId)?.balance).toBe(50_000);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('writes nothing without days or with an archived Account', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const coffee = yield* coffeeOn(userId);
      const { id } = yield* addTemplate(userId, coffee);
      yield* recordTemplate(userId, id, ['2027-01-04']);

      expect((yield* Effect.flip(recordTemplate(userId, id, [])))._tag).toBe('InvalidTransaction');
      yield* removeAccount(userId, coffee.accountId, false);
      const failure = yield* Effect.flip(recordTemplate(userId, id, ['2027-01-05']));

      expect(failure.message).toContain('is archived');
      expect(repositories.transactions).toHaveLength(1);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('refuses a zero amount and a Category of the other kind', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const coffee = yield* coffeeOn(userId);
      for (const wrong of [{ amount: 0 }, { kind: 'income' as const }]) {
        const failure = yield* Effect.flip(addTemplate(userId, { ...coffee, ...wrong }));
        expect(failure._tag).toBe('InvalidTransaction');
      }
      expect(repositories.templates).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect("cannot see, use or change another User's Template", () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { id } = yield* addTemplate(userId, yield* coffeeOn(userId));
      const theirs = yield* coffeeOn(otherId);

      expect(yield* listTemplates(otherId)).toEqual([]);
      for (const attempt of [
        recordTemplate(otherId, id, ['2027-01-04']),
        editTemplate(otherId, id, theirs),
        deleteTemplate(otherId, id),
      ]) {
        expect((yield* Effect.flip(attempt))._tag).toBe('TemplateNotFound');
      }
      expect(repositories.templates).toHaveLength(1);
      expect(repositories.transactions).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('moves to the replacement when its Category is deleted', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const coffee = yield* coffeeOn(userId);
      const cafes = yield* addCategory(userId, { name: 'Cafes', kind: 'expense' });
      yield* addTemplate(userId, { ...coffee, categoryId: cafes.id });

      const refused = yield* Effect.flip(deleteCategory(userId, cafes.id, Option.none()));
      expect(refused._tag).toBe('ReplacementRequired');
      yield* deleteCategory(userId, cafes.id, Option.some(coffee.categoryId));

      expect(yield* listTemplates(userId)).toMatchObject([{ categoryId: coffee.categoryId }]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
