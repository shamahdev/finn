import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  getUserSettings,
  setBudgetWarningThreshold,
  setDefaultCurrency,
} from './manage-user-settings';

const userId = UserId.make('user-1');

describe('User settings', () => {
  it.effect('changes the default currency and keeps the Period start day', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);

      yield* setDefaultCurrency(userId, 'USD');

      expect(yield* getUserSettings(userId)).toEqual({
        userId,
        currency: 'USD',
        periodStartDay: 1,
        budgetWarningThreshold: 80,
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('updates the global budget warning threshold', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);

      yield* setBudgetWarningThreshold(userId, 90);

      expect((yield* getUserSettings(userId)).budgetWarningThreshold).toBe(90);
    }).pipe(Effect.provide(repositories.layer));
  });
});
