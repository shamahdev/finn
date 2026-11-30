import { and, asc, desc, eq, gte, lte, or, sql } from 'drizzle-orm';
import { Effect, Layer, Option, Schema } from 'effect';

import { AccountRepository } from '../../application/account/account-repository';
import { CategoryRepository } from '../../application/category/category-repository';
import { ExchangeRateRepository } from '../../application/exchange-rate/exchange-rate-ports';
import { TransactionRepository } from '../../application/transaction/transaction-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { AccountIcon, AccountId, AccountPresetId } from '../../domain/account/account';
import type { Account } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { TransactionId } from '../../domain/transaction/transaction';
import type { NewTransaction, Transaction } from '../../domain/transaction/transaction';
import { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import { Database } from '../db/database';
import { account, category, exchangeRate, transaction, userSettings } from '../db/schema';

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

type TransactionRow = typeof transaction.$inferSelect;

const toTransaction = (row: TransactionRow): Transaction => {
  const common = {
    id: TransactionId.make(row.id),
    userId: UserId.make(row.userId),
    date: row.date,
    note: row.note,
    accountId: AccountId.make(row.accountId),
    amount: row.amount,
  };
  switch (row.kind) {
    case 'transfer':
      return {
        ...common,
        kind: 'transfer',
        toAccountId: AccountId.make(row.toAccountId ?? ''),
        toAmount: row.toAmount ?? 0,
      };
    case 'adjustment':
      return { ...common, kind: 'adjustment' };
    case 'expense':
    case 'income':
      return {
        ...common,
        kind: row.kind,
        categoryId: CategoryId.make(row.categoryId ?? ''),
        transferId: row.transferId === null ? null : TransactionId.make(row.transferId),
      };
  }
};

const toRow = (value: NewTransaction) => ({
  userId: value.userId,
  kind: value.kind,
  date: value.date,
  note: value.note,
  accountId: value.accountId,
  amount: value.amount,
  categoryId: value.kind === 'expense' || value.kind === 'income' ? value.categoryId : null,
  transferId: value.kind === 'expense' || value.kind === 'income' ? value.transferId : null,
  toAccountId: value.kind === 'transfer' ? value.toAccountId : null,
  toAmount: value.kind === 'transfer' ? value.toAmount : null,
});

export const DrizzleTransactionRepository = Layer.effect(TransactionRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    const select = (where: ReturnType<typeof and>) =>
      Effect.promise(() =>
        db
          .select()
          .from(transaction)
          .where(where)
          .orderBy(desc(transaction.date), desc(transaction.createdAt)),
      ).pipe(Effect.map((rows) => rows.map(toTransaction)));
    const first = (where: ReturnType<typeof and>) =>
      select(where).pipe(Effect.map((rows) => Option.fromNullishOr(rows[0])));

    return {
      add: (added) =>
        Effect.promise(() => db.insert(transaction).values(toRow(added)).returning()).pipe(
          Effect.map(([row]) => toTransaction(row)),
        ),
      update: (updated) =>
        Effect.promise(() =>
          db.update(transaction).set(toRow(updated)).where(eq(transaction.id, updated.id)),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(transaction).where(eq(transaction.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      find: (userId, id) => first(and(eq(transaction.userId, userId), eq(transaction.id, id))),
      feeOf: (transfer) => first(eq(transaction.transferId, transfer.id)),
      listBetween: (userId, from, to) =>
        select(
          and(
            eq(transaction.userId, userId),
            gte(transaction.date, from),
            lte(transaction.date, to),
          ),
        ),
      listForAccount: (accountId) =>
        select(or(eq(transaction.accountId, accountId), eq(transaction.toAccountId, accountId))),
      // Mirrors balanceEffects in the domain: Expenses and sent Transfers subtract.
      totalsByAccount: (userId) =>
        Effect.promise(() =>
          db.execute<{ account_id: string; total: string }>(sql`
            select account_id, sum(total)::text as total from (
              select ${transaction.accountId} as account_id,
                case when ${transaction.kind} in ('expense', 'transfer')
                  then -${transaction.amount} else ${transaction.amount} end as total
              from ${transaction} where ${transaction.userId} = ${userId}
              union all
              select ${transaction.toAccountId}, ${transaction.toAmount}
              from ${transaction}
              where ${transaction.userId} = ${userId} and ${transaction.kind} = 'transfer'
            ) effects group by account_id`),
        ).pipe(
          Effect.map(
            (result) =>
              new Map(
                result.rows.map((row) => [AccountId.make(row.account_id), Number(row.total)]),
              ),
          ),
        ),
      countInCategory: (categoryId) =>
        Effect.promise(() => db.$count(transaction, eq(transaction.categoryId, categoryId))),
      moveToCategory: (from, to) =>
        Effect.promise(() =>
          db.update(transaction).set({ categoryId: to }).where(eq(transaction.categoryId, from)),
        ).pipe(Effect.asVoid),
    };
  }),
);

export const DrizzleRepositories = (db: typeof Database.Service) =>
  Layer.mergeAll(
    DrizzleCategoryRepository,
    DrizzleUserSettingsRepository,
    DrizzleAccountRepository,
    DrizzleExchangeRateRepository,
    DrizzleTransactionRepository,
  ).pipe(Layer.provide(Layer.succeed(Database, db)));
