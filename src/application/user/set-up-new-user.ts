import { Effect } from 'effect';

import { starterSubcategoriesFor, systemCategoriesFor } from '../../domain/category/category';
import type { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import { ensureCashAccount } from '../account/manage-accounts';
import { CategoryRepository } from '../category/category-repository';
import { UserSettingsRepository } from '../user-settings/user-settings-repository';

export const setUpNewUser = Effect.fn('setUpNewUser')(function* (userId: UserId) {
  const categories = yield* CategoryRepository;
  const settings = yield* UserSettingsRepository;
  yield* categories.addAll([...systemCategoriesFor(userId), ...starterSubcategoriesFor(userId)]);
  yield* settings.save(defaultUserSettings(userId));
  yield* ensureCashAccount(userId);
});
