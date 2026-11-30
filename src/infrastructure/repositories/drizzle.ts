import { Effect, Layer } from 'effect';

import { CategoryRepository } from '../../application/category/category-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { Database } from '../db/database';
import { category, userSettings } from '../db/schema';

export const DrizzleCategoryRepository = Layer.effect(CategoryRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      addAll: (categories) =>
        Effect.promise(() => db.insert(category).values([...categories])).pipe(Effect.asVoid),
    };
  }),
);

export const DrizzleUserSettingsRepository = Layer.effect(UserSettingsRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      save: (settings) =>
        Effect.promise(() =>
          db
            .insert(userSettings)
            .values(settings)
            .onConflictDoUpdate({
              target: userSettings.userId,
              set: { currency: settings.currency, periodStartDay: settings.periodStartDay },
            }),
        ).pipe(Effect.asVoid),
    };
  }),
);

export const DrizzleRepositories = (db: typeof Database.Service) =>
  Layer.mergeAll(DrizzleCategoryRepository, DrizzleUserSettingsRepository).pipe(
    Layer.provide(Layer.succeed(Database, db)),
  );
