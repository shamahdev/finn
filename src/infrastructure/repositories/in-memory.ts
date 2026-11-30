import { Effect, Layer } from 'effect';

import { CategoryRepository } from '../../application/category/category-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import type { NewCategory } from '../../domain/category/category';
import type { UserSettings } from '../../domain/user-settings/user-settings';

export const makeInMemoryRepositories = () => {
  const categories: Array<NewCategory> = [];
  const settings = new Map<string, UserSettings>();

  const layer = Layer.mergeAll(
    Layer.succeed(CategoryRepository, {
      addAll: (added) => Effect.sync(() => void categories.push(...added)),
    }),
    Layer.succeed(UserSettingsRepository, {
      save: (saved) => Effect.sync(() => void settings.set(saved.userId, saved)),
    }),
  );

  return { categories, settings, layer };
};
