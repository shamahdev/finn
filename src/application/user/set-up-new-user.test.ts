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
        repositories.categories.filter((c) => c.system && c.kind === kind).map((c) => c.name);
      expect(namesOf('expense')).toEqual([
        'Housing',
        'Groceries',
        'Food & Drinks',
        'Transport',
        'Bills & Utilities',
        'Shopping',
        'Personal Care',
        'Health',
        'Insurance',
        'Family & Pets',
        'Entertainment',
        'Travel',
        'Education',
        'Gifts & Donations',
        'Taxes',
        'Admin Fees',
        'Debt Payment',
        'Uncategorized',
      ]);
      expect(namesOf('income')).toEqual([
        'Salary',
        'Bonus',
        'Freelance & Business',
        'Interest',
        'Investment Returns',
        'Refunds & Cashback',
        'Gift',
        'Loan Disbursement',
        'Other',
      ]);
      expect(repositories.categories.every((c) => c.userId === userId)).toBe(true);
      const bills = repositories.categories.find((c) => c.name === 'Bills & Utilities');
      expect(repositories.categories.filter((c) => !c.system)).toMatchObject([
        { name: 'Subscriptions', parentId: bills?.id },
      ]);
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
