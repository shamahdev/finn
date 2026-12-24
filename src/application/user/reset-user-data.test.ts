import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { systemCategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount } from '../account/manage-accounts';
import { setBudget } from '../budget/manage-budgets';
import { addCategory, setCategoryHidden } from '../category/manage-categories';
import { addDebt } from '../debt/manage-debts';
import { addSalary } from '../salary/manage-salaries';
import { addSubscription } from '../subscription/manage-subscriptions';
import { getUserSettings, setPeriodStartDay } from '../user-settings/manage-user-settings';
import { resetUserData } from './reset-user-data';
import { setUpNewUser } from './set-up-new-user';

const today = '2027-01-20';

const fill = Effect.fn(function* (userId: UserId) {
  yield* setUpNewUser(userId);
  const groceries = systemCategoryId(userId, 'expense', 'Groceries');
  const bca = yield* addAccount(userId, {
    look: { preset: 'bca' },
    currency: 'IDR',
    startingBalance: 10_000_000,
  });
  const pets = yield* addCategory(userId, { name: 'Pets', kind: 'expense' });
  yield* addCategory(userId, { name: 'Vet', kind: 'expense', parentId: pets.id });
  yield* setCategoryHidden(userId, systemCategoryId(userId, 'expense', 'Travel'), true);
  yield* setBudget(userId, { categoryId: groceries, amount: 500_000, currency: 'IDR' }, today);
  yield* setPeriodStartDay(userId, 25);
  const monthly = { unit: 'month', every: 1 } as const;
  yield* addSubscription(
    userId,
    {
      name: 'Netflix',
      accountId: bca.id,
      categoryId: groceries,
      currency: 'IDR',
      basePrice: 186_000,
      tax: { kind: 'fixed', amount: 0 },
      frequency: monthly,
      start: today,
      end: null,
    },
    today,
  );
  yield* addSalary(
    userId,
    {
      name: 'Payroll',
      accountId: bca.id,
      currency: 'IDR',
      amount: 10_000_000,
      frequency: monthly,
      start: today,
      end: null,
      moveWeekendToFriday: true,
    },
    today,
  );
  yield* addDebt(userId, {
    lender: { preset: 'spaylater' },
    currency: 'IDR',
    principal: 3_000_000,
    monthlyRateBasisPoints: 295,
    adminFee: { kind: 'percent', basisPoints: 100 },
    monthlyFee: 0,
    tenor: 3,
    dueDay: 5,
    start: today,
    installment: null,
    disbursedTo: null,
  });
});

describe('resetUserData', () => {
  const userId = UserId.make('user-1');
  const otherId = UserId.make('user-2');

  it.effect('leaves a User as they were right after signing up', () => {
    const repositories = makeInMemoryRepositories();
    const fresh = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId).pipe(Effect.provide(fresh.layer));
      yield* fill(userId);
      expect(repositories.transactions).toHaveLength(2);

      yield* resetUserData(userId);

      expect(repositories.categories).toEqual(fresh.categories);
      expect(repositories.accounts).toEqual(fresh.accounts);
      expect(repositories.transactions).toEqual([]);
      expect(repositories.budgets).toEqual([]);
      expect(repositories.subscriptions).toEqual([]);
      expect(repositories.salaries).toEqual([]);
      expect(repositories.debts).toEqual([]);
      expect(yield* getUserSettings(userId)).toEqual(defaultUserSettings(userId));
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect("does not touch another User's data", () => {
    const repositories = makeInMemoryRepositories();
    const dataOf = (id: UserId) =>
      structuredClone({
        settings: repositories.settings.get(id),
        rows: [
          repositories.categories,
          repositories.accounts,
          repositories.transactions,
          repositories.budgets,
          repositories.subscriptions,
          repositories.salaries,
          repositories.debts,
        ].map((rows) => rows.filter((row) => row.userId === id)),
      });
    return Effect.gen(function* () {
      yield* fill(userId);
      yield* fill(otherId);
      const before = dataOf(otherId);

      yield* resetUserData(userId);

      expect(dataOf(otherId)).toEqual(before);
    }).pipe(Effect.provide(repositories.layer));
  });
});
