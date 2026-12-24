import { Effect } from 'effect';

import type { UserId } from '../../domain/user/user';
import { setUpNewUser } from './set-up-new-user';
import { UserDataRepository } from './user-data-repository';

export const resetUserData = Effect.fn('resetUserData')(function* (userId: UserId) {
  const userData = yield* UserDataRepository;
  yield* userData.clear(userId);
  yield* setUpNewUser(userId);
});
