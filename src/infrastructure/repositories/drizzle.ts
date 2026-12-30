import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  max,
  or,
  sql,
} from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { Effect, Layer, Option, Schema } from 'effect';

import { AccountRepository } from '../../application/account/account-repository';
import { BudgetRepository } from '../../application/budget/budget-repository';
import { CategoryRepository } from '../../application/category/category-repository';
import { DebtRepository } from '../../application/debt/debt-repository';
import { ExchangeRateRepository } from '../../application/exchange-rate/exchange-rate-ports';
import { SalaryRepository } from '../../application/salary/salary-repository';
import { StatementRepository } from '../../application/statement/statement-repository';
import { SubscriptionRepository } from '../../application/subscription/subscription-repository';
import { TemplateRepository } from '../../application/template/template-repository';
import { TransactionRepository } from '../../application/transaction/transaction-repository';
import { UserDataRepository } from '../../application/user/user-data-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { AccountIcon, AccountId, AccountPresetId } from '../../domain/account/account';
import type { Account } from '../../domain/account/account';
import { BudgetEntryId } from '../../domain/budget/budget';
import type { BudgetEntry } from '../../domain/budget/budget';
import { CategoryId } from '../../domain/category/category';
import { DebtId, InstallmentId } from '../../domain/debt/debt';
import type { DebtWithInstallments, Installment, Lender } from '../../domain/debt/debt';
import { otherLenderId, storedLenderId } from '../../domain/debt/debt-terms';
import { SalaryId } from '../../domain/salary/salary';
import type { NewSalary, Salary } from '../../domain/salary/salary';
import { SubscriptionId } from '../../domain/subscription/subscription';
import type { NewSubscription, Subscription } from '../../domain/subscription/subscription';
import { TransactionId } from '../../domain/transaction/transaction';
import { TemplateId } from '../../domain/template/template';
import type { Template } from '../../domain/template/template';
import type { NewTransaction, Posting, Transaction } from '../../domain/transaction/transaction';
import { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import { Database } from '../db/database';
import {
  account,
  budget,
  category,
  debt,
  exchangeRate,
  installment,
  salary,
  statementRow,
  subscription,
  template,
  transaction,
  userSettings,
} from '../db/schema';

const D1_MAX_VARIABLES = 100;

// Splits rows so that each multi-row insert stays under D1's variable limit.
const insertChunks = <T>(table: SQLiteTable, rows: ReadonlyArray<T>): Array<Array<T>> => {
  const size = Math.floor(D1_MAX_VARIABLES / Object.keys(getTableColumns(table)).length);
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, index) =>
    rows.slice(index * size, (index + 1) * size),
  );
};

const toCategory = (row: typeof category.$inferSelect) => ({
  id: CategoryId.make(row.id),
  userId: UserId.make(row.userId),
  parentId: row.parentId === null ? null : CategoryId.make(row.parentId),
  name: row.name,
  kind: row.kind,
  system: row.system,
  hidden: row.hidden,
});

export const DrizzleCategoryRepository = Layer.effect(CategoryRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      addAll: (categories) => {
        const [first, ...rest] = insertChunks(category, categories).map((chunk) =>
          db.insert(category).values(chunk).onConflictDoNothing(),
        );
        return first === undefined
          ? Effect.void
          : Effect.promise(() => db.batch([first, ...rest])).pipe(Effect.asVoid);
      },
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
      countChildren: (parentId) =>
        Effect.promise(() => db.$count(category, eq(category.parentId, parentId))),
      update: (updated) =>
        Effect.promise(() =>
          db
            .update(category)
            .set({ name: updated.name, hidden: updated.hidden, parentId: updated.parentId })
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
              set: {
                currency: settings.currency,
                periodStartDay: settings.periodStartDay,
                budgetWarningThreshold: settings.budgetWarningThreshold,
              },
            }),
        ).pipe(Effect.asVoid),
      get: (userId) =>
        Effect.promise(() =>
          db.select().from(userSettings).where(eq(userSettings.userId, userId)),
        ).pipe(
          Effect.map(([row]) =>
            row
              ? {
                  userId,
                  currency: row.currency,
                  periodStartDay: row.periodStartDay,
                  budgetWarningThreshold: row.budgetWarningThreshold,
                }
              : defaultUserSettings(userId),
          ),
        ),
    };
  }),
);

const toBudgetEntry = (row: typeof budget.$inferSelect): BudgetEntry => ({
  id: BudgetEntryId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  categoryId: CategoryId.make(row.categoryId),
  effectiveFrom: row.effectiveFrom,
  currency: row.currency,
  amount: row.amount,
});

export const DrizzleBudgetRepository = Layer.effect(BudgetRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      listFor: (userId) =>
        Effect.promise(() =>
          db
            .select()
            .from(budget)
            .where(eq(budget.userId, userId))
            .orderBy(asc(budget.effectiveFrom)),
        ).pipe(Effect.map((rows) => rows.map(toBudgetEntry))),
      upsert: (entry) =>
        Effect.promise(() =>
          db
            .insert(budget)
            .values(entry)
            .onConflictDoUpdate({
              target: [budget.categoryId, budget.effectiveFrom],
              set: { name: entry.name, amount: entry.amount, currency: entry.currency },
            })
            .returning(),
        ).pipe(Effect.map(([row]) => toBudgetEntry(row))),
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
  isDefaultExpense: row.isDefaultExpense,
  isDefaultIncome: row.isDefaultIncome,
  accountNumber: row.accountNumber ?? null,
  label: row.label ?? null,
  sortOrder: row.sortOrder,
});

export const DrizzleAccountRepository = Layer.effect(AccountRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      add: (added) =>
        Effect.promise(() =>
          db
            .insert(account)
            .values({
              ...added,
              sortOrder: sql<number>`(select coalesce(max(${account.sortOrder}), -1) + 1 from ${account} where ${account.userId} = ${added.userId})`,
            })
            .returning(),
        ).pipe(Effect.map(([row]) => toAccount(row))),
      addIfAbsent: (added) =>
        Effect.promise(() => db.insert(account).values(added).onConflictDoNothing()).pipe(
          Effect.asVoid,
        ),
      listFor: (userId) =>
        Effect.promise(() =>
          db
            .select()
            .from(account)
            .where(eq(account.userId, userId))
            .orderBy(asc(account.sortOrder), asc(account.createdAt)),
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
              isDefaultExpense: updated.isDefaultExpense,
              isDefaultIncome: updated.isDefaultIncome,
              accountNumber: updated.accountNumber,
              label: updated.label,
            })
            .where(eq(account.id, updated.id)),
        ).pipe(Effect.asVoid),
      reorder: (userId, orderedIds) => {
        const [first, ...rest] = orderedIds.map((id, sortOrder) =>
          db
            .update(account)
            .set({ sortOrder })
            .where(and(eq(account.userId, userId), eq(account.id, id))),
        );
        return first === undefined
          ? Effect.void
          : Effect.promise(() => db.batch([first, ...rest])).pipe(Effect.asVoid);
      },
      clearDefaults: (userId, defaults) => {
        if (defaults.expense && defaults.income) {
          return Effect.promise(() =>
            db
              .update(account)
              .set({ isDefaultExpense: false, isDefaultIncome: false })
              .where(eq(account.userId, userId)),
          ).pipe(Effect.asVoid);
        }
        if (defaults.expense) {
          return Effect.promise(() =>
            db.update(account).set({ isDefaultExpense: false }).where(eq(account.userId, userId)),
          ).pipe(Effect.asVoid);
        }
        if (defaults.income) {
          return Effect.promise(() =>
            db.update(account).set({ isDefaultIncome: false }).where(eq(account.userId, userId)),
          ).pipe(Effect.asVoid);
        }
        return Effect.void;
      },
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
      onOrBefore: (day) =>
        Effect.promise(() =>
          db
            .select()
            .from(exchangeRate)
            .where(lte(exchangeRate.date, day))
            .orderBy(desc(exchangeRate.date))
            .limit(1),
        ).pipe(
          Effect.map(([row]) =>
            Option.map(Option.fromNullishOr(row), ({ date, idrPerUsd }) => ({ date, idrPerUsd })),
          ),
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
        posting: toPosting(row),
        generated: row.generated,
      };
  }
};

const toPosting = (row: TransactionRow): Posting | null => {
  if (row.scheduledFor === null) {
    return null;
  }
  if (row.subscriptionId !== null) {
    return { source: 'subscription', sourceId: row.subscriptionId, scheduledFor: row.scheduledFor };
  }
  if (row.salaryId !== null) {
    return { source: 'salary', sourceId: row.salaryId, scheduledFor: row.scheduledFor };
  }
  return null;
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
  subscriptionId:
    (value.kind === 'expense' || value.kind === 'income') &&
    value.posting?.source === 'subscription'
      ? value.posting.sourceId
      : null,
  salaryId:
    (value.kind === 'expense' || value.kind === 'income') && value.posting?.source === 'salary'
      ? value.posting.sourceId
      : null,
  scheduledFor:
    value.kind === 'expense' || value.kind === 'income'
      ? (value.posting?.scheduledFor ?? null)
      : null,
  generated: (value.kind === 'expense' || value.kind === 'income') && value.generated,
});

// Selects rows from one JSON variable, in the order of the table's columns. A
// Statement can hold hundreds of rows, and an insert of plain values fits five
// Transactions under D1's variable limit.
const selectJson = <T extends SQLiteTable>(
  table: T,
  rows: ReadonlyArray<Record<keyof T['$inferSelect'], string | number | boolean | null>>,
) => {
  const columns = Object.keys(getTableColumns(table)).map((name) => sql.raw(`value ->> '${name}'`));
  return sql`select ${sql.join(columns, sql`, `)} from json_each(${JSON.stringify(rows)})`;
};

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
      addAll: (added) => {
        const now = Date.now();
        const rows = added.map((value) => ({
          ...toRow(value),
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        }));
        return Effect.promise(() =>
          db.insert(transaction).select(selectJson(transaction, rows)),
        ).pipe(Effect.asVoid);
      },
      addPosting: (added) =>
        Effect.promise(() =>
          db
            .insert(transaction)
            .values(toRow(added))
            .onConflictDoNothing()
            .returning({ id: transaction.id }),
        ).pipe(Effect.map((rows) => rows.length > 0)),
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
          db.all<{ account_id: string; total: number }>(sql`
            select account_id, sum(total) as total from (
              select ${transaction.accountId} as account_id,
                case when ${transaction.kind} in ('expense', 'transfer')
                  then -${transaction.amount} else ${transaction.amount} end as total
              from ${transaction} where ${transaction.userId} = ${userId}
              union all
              select ${transaction.toAccountId} as account_id, ${transaction.toAmount} as total
              from ${transaction}
              where ${transaction.userId} = ${userId} and ${transaction.kind} = 'transfer'
            ) effects group by account_id`),
        ).pipe(
          Effect.map(
            (rows) =>
              new Map(rows.map((row) => [AccountId.make(row.account_id), Number(row.total)])),
          ),
        ),
      categoriesByUse: (userId, from) =>
        Effect.promise(() =>
          db
            .select({ id: transaction.categoryId })
            .from(transaction)
            .where(
              and(
                eq(transaction.userId, userId),
                gte(transaction.date, from),
                eq(transaction.generated, false),
                isNull(transaction.transferId),
                isNotNull(transaction.categoryId),
              ),
            )
            .groupBy(transaction.categoryId)
            .orderBy(desc(count()), desc(max(transaction.date))),
        ).pipe(
          Effect.map((rows) =>
            rows.flatMap(({ id }) => (id === null ? [] : [CategoryId.make(id)])),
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

export const DrizzleStatementRepository = Layer.effect(StatementRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      importedRows: (accountId) =>
        Effect.promise(() =>
          db
            .select({ key: statementRow.key, transactionId: statementRow.transactionId })
            .from(statementRow)
            .where(eq(statementRow.accountId, accountId)),
        ).pipe(
          Effect.map(
            (rows) => new Map(rows.map((row) => [row.key, TransactionId.make(row.transactionId)])),
          ),
        ),
      save: ({ accountId, added, linked, startingBalance }) => {
        const now = Date.now();
        const inserted = added.map(({ key, transaction: value }) => ({
          key,
          row: { ...toRow(value), id: crypto.randomUUID(), createdAt: now, updatedAt: now },
        }));
        const rows = [
          ...inserted.map(({ key, row }) => ({ accountId, key, transactionId: row.id })),
          ...linked.map((row) => ({ ...row, accountId })),
        ];
        return Effect.promise(() =>
          db.batch([
            db.insert(transaction).select(
              selectJson(
                transaction,
                inserted.map(({ row }) => row),
              ),
            ),
            db.insert(statementRow).select(selectJson(statementRow, rows)),
            db.update(account).set({ startingBalance }).where(eq(account.id, accountId)),
          ]),
        ).pipe(Effect.asVoid);
      },
    };
  }),
);

const toSubscription = (row: typeof subscription.$inferSelect): Subscription => ({
  id: SubscriptionId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  accountId: AccountId.make(row.accountId),
  categoryId: CategoryId.make(row.categoryId),
  currency: row.currency,
  basePrice: row.basePrice,
  tax: row.tax,
  frequency: { unit: row.frequencyUnit, every: row.frequencyEvery },
  start: row.start,
  end: row.end,
  pausedUntil: row.pausedUntil,
  postedThrough: row.postedThrough,
});

const subscriptionRow = (value: NewSubscription) => ({
  userId: value.userId,
  name: value.name,
  accountId: value.accountId,
  categoryId: value.categoryId,
  currency: value.currency,
  basePrice: value.basePrice,
  tax: value.tax,
  frequencyUnit: value.frequency.unit,
  frequencyEvery: value.frequency.every,
  start: value.start,
  end: value.end,
  pausedUntil: value.pausedUntil,
  postedThrough: value.postedThrough,
});

export const DrizzleSubscriptionRepository = Layer.effect(SubscriptionRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    const select = (where: ReturnType<typeof and>) =>
      Effect.promise(() =>
        db.select().from(subscription).where(where).orderBy(asc(subscription.name)),
      ).pipe(Effect.map((rows) => rows.map(toSubscription)));
    return {
      add: (added) =>
        Effect.promise(() =>
          db.insert(subscription).values(subscriptionRow(added)).returning(),
        ).pipe(Effect.map(([row]) => toSubscription(row))),
      update: (updated) =>
        Effect.promise(() =>
          db
            .update(subscription)
            .set(subscriptionRow(updated))
            .where(eq(subscription.id, updated.id)),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(subscription).where(eq(subscription.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      find: (userId, id) =>
        select(and(eq(subscription.userId, userId), eq(subscription.id, id))).pipe(
          Effect.map((rows) => Option.fromNullishOr(rows[0])),
        ),
      listFor: (userId) => select(eq(subscription.userId, userId)),
      listDue: (today) =>
        select(
          and(
            lte(subscription.postedThrough, today),
            or(isNull(subscription.end), gt(subscription.end, subscription.postedThrough)),
            or(isNull(subscription.pausedUntil), lt(subscription.pausedUntil, today)),
          ),
        ),
      countInCategory: (categoryId) =>
        Effect.promise(() => db.$count(subscription, eq(subscription.categoryId, categoryId))),
      moveToCategory: (from, to) =>
        Effect.promise(() =>
          db.update(subscription).set({ categoryId: to }).where(eq(subscription.categoryId, from)),
        ).pipe(Effect.asVoid),
    };
  }),
);

const toSalary = (row: typeof salary.$inferSelect): Salary => ({
  id: SalaryId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  accountId: AccountId.make(row.accountId),
  currency: row.currency,
  amount: row.amount,
  frequency: { unit: row.frequencyUnit, every: row.frequencyEvery },
  start: row.start,
  end: row.end,
  moveWeekendToFriday: row.moveWeekendToFriday,
  postedThrough: row.postedThrough,
});

const salaryRow = (value: NewSalary) => ({
  userId: value.userId,
  name: value.name,
  accountId: value.accountId,
  currency: value.currency,
  amount: value.amount,
  frequencyUnit: value.frequency.unit,
  frequencyEvery: value.frequency.every,
  start: value.start,
  end: value.end,
  moveWeekendToFriday: value.moveWeekendToFriday,
  postedThrough: value.postedThrough,
});

export const DrizzleSalaryRepository = Layer.effect(SalaryRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    const select = (where: ReturnType<typeof and>) =>
      Effect.promise(() => db.select().from(salary).where(where).orderBy(asc(salary.name))).pipe(
        Effect.map((rows) => rows.map(toSalary)),
      );
    return {
      add: (added) =>
        Effect.promise(() => db.insert(salary).values(salaryRow(added)).returning()).pipe(
          Effect.map(([row]) => toSalary(row)),
        ),
      update: (updated) =>
        Effect.promise(() =>
          db.update(salary).set(salaryRow(updated)).where(eq(salary.id, updated.id)),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(salary).where(eq(salary.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      find: (userId, id) =>
        select(and(eq(salary.userId, userId), eq(salary.id, id))).pipe(
          Effect.map((rows) => Option.fromNullishOr(rows[0])),
        ),
      listFor: (userId) => select(eq(salary.userId, userId)),
      listDue: (today) =>
        select(
          and(
            lte(salary.postedThrough, today),
            or(isNull(salary.end), gt(salary.end, salary.postedThrough)),
          ),
        ),
    };
  }),
);

const toTemplate = (row: typeof template.$inferSelect): Template => ({
  id: TemplateId.make(row.id),
  userId: UserId.make(row.userId),
  name: row.name,
  kind: row.kind,
  accountId: AccountId.make(row.accountId),
  categoryId: CategoryId.make(row.categoryId),
  amount: row.amount,
  note: row.note,
});

export const DrizzleTemplateRepository = Layer.effect(TemplateRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    const select = (where: ReturnType<typeof and>) =>
      Effect.promise(() =>
        db.select().from(template).where(where).orderBy(asc(template.name)),
      ).pipe(Effect.map((rows) => rows.map(toTemplate)));
    return {
      add: (added) =>
        Effect.promise(() => db.insert(template).values(added).returning()).pipe(
          Effect.map(([row]) => toTemplate(row)),
        ),
      update: ({ id, ...values }) =>
        Effect.promise(() => db.update(template).set(values).where(eq(template.id, id))).pipe(
          Effect.asVoid,
        ),
      remove: (removed) =>
        Effect.promise(() => db.delete(template).where(eq(template.id, removed.id))).pipe(
          Effect.asVoid,
        ),
      find: (userId, id) =>
        select(and(eq(template.userId, userId), eq(template.id, id))).pipe(
          Effect.map((rows) => Option.fromNullishOr(rows[0])),
        ),
      listFor: (userId) => select(eq(template.userId, userId)),
      countInCategory: (categoryId) =>
        Effect.promise(() => db.$count(template, eq(template.categoryId, categoryId))),
      moveToCategory: (from, to) =>
        Effect.promise(() =>
          db.update(template).set({ categoryId: to }).where(eq(template.categoryId, from)),
        ).pipe(Effect.asVoid),
    };
  }),
);

const toInstallment = (row: typeof installment.$inferSelect): Installment => ({
  id: InstallmentId.make(row.id),
  debtId: DebtId.make(row.debtId),
  number: row.number,
  dueDate: row.dueDate,
  amount: row.amount,
  paidBy: row.paidBy === null ? null : TransactionId.make(row.paidBy),
});

// Debts from a custom Lender or a dropped preset keep their stored name.
const toLender = (value: (typeof debt.$inferSelect)['lender']): Lender => ({
  preset: 'preset' in value ? storedLenderId(value.preset) : otherLenderId,
});

export const DrizzleDebtRepository = Layer.effect(DebtRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    const withInstallments = (rows: ReadonlyArray<typeof debt.$inferSelect>) =>
      Effect.promise(async () => {
        const ids = rows.map((row) => row.id);
        const installments =
          ids.length === 0
            ? []
            : await db
                .select()
                .from(installment)
                .where(inArray(installment.debtId, ids))
                .orderBy(asc(installment.number));
        return rows.map((row): DebtWithInstallments => ({
          id: DebtId.make(row.id),
          userId: UserId.make(row.userId),
          lender: toLender(row.lender),
          name: row.name,
          label: row.label,
          currency: row.currency,
          tenor: row.tenor,
          dueDay: row.dueDay,
          minimumPercent: row.minimumPercent,
          start: row.start,
          disbursedTo: row.disbursedTo === null ? null : AccountId.make(row.disbursedTo),
          installments: installments.filter((i) => i.debtId === row.id).map(toInstallment),
        }));
      });
    const select = (where: ReturnType<typeof and>) =>
      Effect.promise(() => db.select().from(debt).where(where).orderBy(asc(debt.start))).pipe(
        Effect.flatMap(withInstallments),
      );
    return {
      add: (added, installments) =>
        Effect.promise(async () => {
          const id = crypto.randomUUID();
          const insertDebt = db
            .insert(debt)
            .values({
              ...added,
              id,
              principal: installments.reduce((sum, i) => sum + i.amount, 0),
              monthlyRateBasisPoints: 0,
              adminFee: { kind: 'fixed', amount: 0 },
              monthlyFee: 0,
            })
            .returning();
          const [[row]] = await db.batch([
            insertDebt,
            ...insertChunks(installment, installments).map((chunk) =>
              db.insert(installment).values(chunk.map((i) => ({ ...i, debtId: id }))),
            ),
          ]);
          return row;
        }).pipe(
          Effect.flatMap((row) => withInstallments([row])),
          Effect.map(([created]) => created),
        ),
      update: (updated, installments) =>
        Effect.promise(() =>
          db.batch([
            db
              .update(debt)
              .set({
                lender: updated.lender,
                name: updated.name,
                label: updated.label,
                currency: updated.currency,
                tenor: updated.tenor,
                dueDay: updated.dueDay,
                minimumPercent: updated.minimumPercent,
                start: updated.start,
              })
              .where(eq(debt.id, updated.id)),
            db
              .delete(installment)
              .where(and(eq(installment.debtId, updated.id), isNull(installment.paidBy))),
            ...insertChunks(installment, installments).map((chunk) =>
              db.insert(installment).values(chunk.map((i) => ({ ...i, debtId: updated.id }))),
            ),
          ]),
        ).pipe(Effect.asVoid),
      remove: (removed) =>
        Effect.promise(() => db.delete(debt).where(eq(debt.id, removed.id))).pipe(Effect.asVoid),
      find: (userId, id) =>
        select(and(eq(debt.userId, userId), eq(debt.id, id))).pipe(
          Effect.map((rows) => Option.fromNullishOr(rows[0])),
        ),
      findByInstallment: (userId, id) =>
        select(
          and(
            eq(debt.userId, userId),
            inArray(
              debt.id,
              db.select({ id: installment.debtId }).from(installment).where(eq(installment.id, id)),
            ),
          ),
        ).pipe(Effect.map((rows) => Option.fromNullishOr(rows[0]))),
      listFor: (userId) => select(eq(debt.userId, userId)),
      markPaid: (id, by) =>
        Effect.promise(() =>
          db.update(installment).set({ paidBy: by }).where(eq(installment.id, id)),
        ).pipe(Effect.asVoid),
    };
  }),
);

const customCategoriesOf = (userId: UserId) =>
  and(eq(category.userId, userId), eq(category.system, false));

// Deletes run child first: a Subscription or Template blocks deleting its Category, and a
// Category blocks deleting its parent. D1 runs a batch as one transaction.
export const DrizzleUserDataRepository = Layer.effect(UserDataRepository)(
  Effect.gen(function* () {
    const db = yield* Database;
    return {
      counts: (userId) =>
        Effect.promise(async () => {
          const [
            accounts,
            transactions,
            budgets,
            subscriptions,
            salaries,
            debts,
            templates,
            customCategories,
          ] = await db.batch([
            db.select({ n: count() }).from(account).where(eq(account.userId, userId)),
            db.select({ n: count() }).from(transaction).where(eq(transaction.userId, userId)),
            db.select({ n: count() }).from(budget).where(eq(budget.userId, userId)),
            db.select({ n: count() }).from(subscription).where(eq(subscription.userId, userId)),
            db.select({ n: count() }).from(salary).where(eq(salary.userId, userId)),
            db.select({ n: count() }).from(debt).where(eq(debt.userId, userId)),
            db.select({ n: count() }).from(template).where(eq(template.userId, userId)),
            db.select({ n: count() }).from(category).where(customCategoriesOf(userId)),
          ]);
          return {
            accounts: accounts[0].n,
            transactions: transactions[0].n,
            budgets: budgets[0].n,
            subscriptions: subscriptions[0].n,
            salaries: salaries[0].n,
            debts: debts[0].n,
            templates: templates[0].n,
            customCategories: customCategories[0].n,
          };
        }),
      clear: (userId) => {
        return Effect.promise(() =>
          db.batch([
            db.delete(debt).where(eq(debt.userId, userId)),
            db.delete(transaction).where(eq(transaction.userId, userId)),
            db.delete(subscription).where(eq(subscription.userId, userId)),
            db.delete(salary).where(eq(salary.userId, userId)),
            db.delete(template).where(eq(template.userId, userId)),
            db.delete(budget).where(eq(budget.userId, userId)),
            db.delete(account).where(eq(account.userId, userId)),
            db
              .delete(category)
              .where(and(eq(category.userId, userId), isNotNull(category.parentId))),
            db.delete(category).where(eq(category.userId, userId)),
            db.delete(userSettings).where(eq(userSettings.userId, userId)),
          ]),
        ).pipe(Effect.asVoid);
      },
    };
  }),
);

export const DrizzleRepositories = (db: typeof Database.Service) =>
  Layer.mergeAll(
    DrizzleCategoryRepository,
    DrizzleUserSettingsRepository,
    DrizzleBudgetRepository,
    DrizzleAccountRepository,
    DrizzleExchangeRateRepository,
    DrizzleTransactionRepository,
    DrizzleStatementRepository,
    DrizzleSubscriptionRepository,
    DrizzleSalaryRepository,
    DrizzleDebtRepository,
    DrizzleTemplateRepository,
    DrizzleUserDataRepository,
  ).pipe(Layer.provide(Layer.succeed(Database, db)));
