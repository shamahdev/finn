import { and, asc, desc, eq } from 'drizzle-orm';
import { Effect, Layer, Option, Schema } from 'effect';

import { AccountRepository } from '../../application/account/account-repository';
import { CategoryRepository } from '../../application/category/category-repository';
import { ExchangeRateRepository } from '../../application/exchange-rate/exchange-rate-ports';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { AccountIcon, AccountId, AccountPresetId } from '../../domain/account/account';
import type { Account } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import { Database } from '../db/database';
import { account, category, exchangeRate, userSettings } from '../db/schema';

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
      get: (userId) =>
        Effect.promise(() =>
          db.select().from(userSettings).where(eq(userSettings.userId, userId)),
        ).pipe(
          Effect.map(([row]) =>
            row
              ? { userId, currency: row.currency, periodStartDay: row.periodStartDay }
              : defaultUserSettings(userId),
          ),
        ),
    };
  }),
);

const toAccount = (row: typeof account.$inferSelect): Account => ({
  id: AccountId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  preset: Schema.is(AccountPresetId)(row.preset) ? row.preset : null,
  icon: Schema.is(AccountIcon)(row.icon) ? row.icon : 'wallet',
  color: row.color,
  currency: row.currency,
  startingBalance: row.startingBalance,
  archived: row.archived,
});

export const DrizzleAccountRepository = Layer.effect(AccountRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      add: (added) =>
        Effect.promise(() => db.insert(account).values(added).returning()).pipe(
          Effect.map(([row]) => toAccount(row)),
        ),
      listFor: (userId) =>
        Effect.promise(() =>
          db
            .select()
            .from(account)
            .where(eq(account.userId, userId))
            .orderBy(asc(account.createdAt)),
        ).pipe(Effect.map((rows) => rows.map(toAccount))),
      find: (userId, id) =>
        Effect.promise(() =>
          db
            .select()
            .from(account)
            .where(and(eq(account.userId, userId), eq(account.id, id))),
        ).pipe(Effect.map(([row]) => Option.map(Option.fromNullishOr(row), toAccount))),
      update: (updated) =>
        Effect.promise(() =>
          db
            .update(account)
            .set({
              name: updated.name,
              preset: updated.preset,
              icon: updated.icon,
              color: updated.color,
              startingBalance: updated.startingBalance,
              archived: updated.archived,
            })
            .where(eq(account.id, updated.id)),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(account).where(eq(account.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      // There is no Transaction table yet, so no Account has Transactions.
      transactionTotals: () => Effect.succeed(new Map()),
      removeTransactions: () => Effect.void,
    };
  }),
);

export const DrizzleExchangeRateRepository = Layer.effect(ExchangeRateRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      save: (rate) =>
        Effect.promise(() => db.insert(exchangeRate).values(rate).onConflictDoNothing()).pipe(
          Effect.asVoid,
        ),
      latest: () =>
        Effect.promise(() =>
          db.select().from(exchangeRate).orderBy(desc(exchangeRate.date)).limit(1),
        ).pipe(
          Effect.map(([row]) =>
            Option.map(Option.fromNullishOr(row), ({ date, idrPerUsd }) => ({ date, idrPerUsd })),
          ),
        ),
    };
  }),
);

export const DrizzleRepositories = (db: typeof Database.Service) =>
  Layer.mergeAll(
    DrizzleCategoryRepository,
    DrizzleUserSettingsRepository,
    DrizzleAccountRepository,
    DrizzleExchangeRateRepository,
  ).pipe(Layer.provide(Layer.succeed(Database, db)));
