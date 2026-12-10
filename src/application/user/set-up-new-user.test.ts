import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { setUpNewUser } from './set-up-new-user';

describe('setUpNewUser', () => {
  const userId = UserId.make('user-1');

  it.effect('gives a new User every System category', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);

      const namesOf = (kind: string) =>
        repositories.categories.filter((c) => c.kind === kind).map((c) => c.name);
      expect(namesOf('expense')).toEqual([
        'Housing',
        'Groceries',
        'Food & Drinks',
        'Transport',
        'Bills',
        'Subscriptions',
        'Shopping',
        'Personal Care',
        'Health',
        'Insurance',
        'Family',
        'Entertainment',
        'Travel',
        'Education',
        'Gifts & Donations',
        'Investments',
        'Taxes',
        'Admin Fees',
        'Debt Payment',
        'Uncategorized',
      ]);
      expect(namesOf('income')).toEqual([
        'Salary',
        'Bonus',
        'Freelance',
        'Interest',
        'Investments',
        'Refunds & Cashback',
        'Gift',
        'Loan Disbursement',
        'Other',
      ]);
      expect(repositories.categories.every((c) => c.system && c.userId === userId)).toBe(true);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('gives a new User IDR and a Period that starts on day 1', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);

      expect(repositories.settings.get(userId)).toEqual({
        userId,
        currency: 'IDR',
        periodStartDay: 1,
        budgetWarningThreshold: 80,
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('gives a new User an active Cash Account so nothing is blocked', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);

      expect(repositories.accounts).toMatchObject([
        {
          userId,
          name: 'Cash',
          preset: 'cash',
          icon: 'cash',
          currency: 'IDR',
          startingBalance: 0,
          archived: false,
        },
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
