import { and, asc, desc, eq } from 'drizzle-orm';
import { Effect, Layer, Option } from 'effect';

import { CategoryRepository } from '../../application/category/category-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { Database } from '../db/database';
import { category, userSettings } from '../db/schema';

const toCategory = (row: typeof category.$inferSelect) => ({
  id: CategoryId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  kind: row.kind,
  system: row.system,
  hidden: row.hidden,
});

export const DrizzleCategoryRepository = Layer.effect(CategoryRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      addAll: (categories) =>
        Effect.promise(() => db.insert(category).values([...categories])).pipe(Effect.asVoid),
      add: (added) =>
        Effect.promise(() => db.insert(category).values(added).returning()).pipe(
          Effect.map(([row]) => toCategory(row)),
        ),
      listFor: (userId) =>
        Effect.promise(() =>
          db
            .select()
            .from(category)
            .where(eq(category.userId, userId))
            .orderBy(asc(category.kind), desc(category.system), asc(category.name)),
        ).pipe(Effect.map((rows) => rows.map(toCategory))),
      find: (userId, id) =>
        Effect.promise(() =>
          db
            .select()
            .from(category)
            .where(and(eq(category.userId, userId), eq(category.id, id))),
        ).pipe(Effect.map(([row]) => Option.map(Option.fromNullishOr(row), toCategory))),
      update: (updated) =>
        Effect.promise(() =>
          db
            .update(category)
            .set({ name: updated.name, hidden: updated.hidden })
            .where(eq(category.id, updated.id)),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(category).where(eq(category.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      // There is no Transaction table yet, so no Category is in use.
      countTransactions: () => Effect.succeed(0),
      moveTransactions: () => Effect.void,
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
