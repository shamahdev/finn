import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { setUpNewUser } from '../user/set-up-new-user';
import { getUserSettings, setDefaultCurrency } from './manage-user-settings';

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
      });
    }).pipe(Effect.provide(repositories.layer));
  });
});
