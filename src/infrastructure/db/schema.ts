import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  integer,
  jsonb,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// Better Auth tables. Its "account" model is renamed to auth_account so it
// cannot be confused with an Account (see GLOSSARY.md).
export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...timestamps,
});

export const session = pgTable(
  'session',
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [index().on(table.userId)],
);

export const authAccount = pgTable(
  'auth_account',
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps,
  },
  (table) => [index().on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index().on(table.identifier)],
);

// Better Auth's API-key plugin. A row is a Personal key; `key` holds only its hash.
export const apikey = pgTable(
  'apikey',
  {
    id: text().primaryKey(),
    configId: text().notNull().default('default'),
    name: text(),
    start: text(),
    referenceId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    prefix: text(),
    key: text().notNull(),
    refillInterval: integer(),
    refillAmount: integer(),
    lastRefillAt: timestamp({ withTimezone: true }),
    enabled: boolean().default(true),
    rateLimitEnabled: boolean().default(true),
    rateLimitTimeWindow: integer(),
    rateLimitMax: integer(),
    requestCount: integer().default(0),
    remaining: integer(),
    lastRequest: timestamp({ withTimezone: true }),
    expiresAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull(),
    permissions: text(),
    metadata: text(),
  },
  (table) => [index().on(table.referenceId), index().on(table.key), index().on(table.configId)],
);

// Better Auth's passkey plugin: one row per registered passkey.
export const passkey = pgTable(
  'passkey',
  {
    id: text().primaryKey(),
    name: text(),
    publicKey: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    credentialID: text('credential_id').notNull(),
    counter: integer().notNull(),
    deviceType: text().notNull(),
    backedUp: boolean().notNull(),
    transports: text(),
    createdAt: timestamp({ withTimezone: true }),
    aaguid: text(),
  },
  (table) => [index().on(table.userId), index().on(table.credentialID)],
);

export const categoryKind = pgEnum('category_kind', ['expense', 'income']);

export const category = pgTable(
  'category',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    parentId: uuid().references((): AnyPgColumn => category.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    kind: categoryKind().notNull(),
    system: boolean().notNull().default(false),
    hidden: boolean().notNull().default(false),
    ...timestamps,
  },
  (table) => [index().on(table.userId), index().on(table.parentId)],
);

export const currency = pgEnum('currency', ['IDR', 'USD']);

export const userSettings = pgTable(
  'user_settings',
  {
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    currency: currency().notNull(),
    periodStartDay: smallint().notNull(),
    budgetWarningThreshold: smallint().notNull().default(80),
    ...timestamps,
  },
  (table) => [
    check('period_start_day_range', sql`${table.periodStartDay} between 1 and 31`),
    check('budget_warning_threshold_range', sql`${table.budgetWarningThreshold} between 1 and 100`),
  ],
);

// Effective-from Period entries (ADR 0006). Null amount/currency marks a removal.
export const budget = pgTable(
  'budget',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    categoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: 'cascade' }),
    effectiveFrom: text().notNull(),
    currency: currency(),
    amount: bigint({ mode: 'number' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('budget_category_effective_from').on(table.categoryId, table.effectiveFrom),
    index().on(table.userId),
    check(
      'budget_amount_and_currency',
      sql`(${table.amount} is null and ${table.currency} is null) or (${table.amount} is not null and ${table.amount} > 0 and ${table.currency} is not null)`,
    ),
  ],
);

// Amounts are integers in the currency's minor unit (ADR 0005).
export const account = pgTable(
  'account',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    preset: text(),
    icon: text().notNull(),
    color: text().notNull(),
    currency: currency().notNull(),
    startingBalance: bigint({ mode: 'number' }).notNull().default(0),
    archived: boolean().notNull().default(false),
    ...timestamps,
  },
  (table) => [index().on(table.userId)],
);

// Shared by all Users. One row per date that Frankfurter published.
export const exchangeRate = pgTable('exchange_rate', {
  date: date({ mode: 'string' }).primaryKey(),
  idrPerUsd: doublePrecision().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const frequencyUnit = pgEnum('frequency_unit', ['day', 'week', 'month', 'year']);

// `tax` is { kind: 'percent', basisPoints } or { kind: 'fixed', amount }.
export const subscription = pgTable(
  'subscription',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    accountId: uuid()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    categoryId: uuid()
      .notNull()
      .references(() => category.id),
    currency: currency().notNull(),
    basePrice: bigint({ mode: 'number' }).notNull(),
    tax: jsonb()
      .$type<{ kind: 'percent'; basisPoints: number } | { kind: 'fixed'; amount: number }>()
      .notNull(),
    frequencyUnit: frequencyUnit().notNull(),
    frequencyEvery: integer().notNull(),
    start: date({ mode: 'string' }).notNull(),
    end: date({ mode: 'string' }),
    postedThrough: date({ mode: 'string' }).notNull(),
    ...timestamps,
  },
  (table) => [index().on(table.userId), index().on(table.postedThrough)],
);

// `amount` is take-home pay. `posted_through` is a scheduled date, before
// any move to the Friday before a weekend.
export const salary = pgTable(
  'salary',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    accountId: uuid()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    currency: currency().notNull(),
    amount: bigint({ mode: 'number' }).notNull(),
    frequencyUnit: frequencyUnit().notNull(),
    frequencyEvery: integer().notNull(),
    start: date({ mode: 'string' }).notNull(),
    end: date({ mode: 'string' }),
    moveWeekendToFriday: boolean().notNull().default(true),
    postedThrough: date({ mode: 'string' }).notNull(),
    ...timestamps,
  },
  (table) => [index().on(table.userId), index().on(table.postedThrough)],
);

export const transactionKind = pgEnum('transaction_kind', [
  'expense',
  'income',
  'transfer',
  'adjustment',
]);

// One row per Transaction (GLOSSARY). `amount` leaves or enters `account_id`;
// a Transfer also puts `to_amount` into `to_account_id`. An Adjustment's
// amount is signed. A Transfer fee is an Expense whose `transfer_id` points at
// its Transfer.
export const transaction = pgTable(
  'transaction',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: transactionKind().notNull(),
    date: date({ mode: 'string' }).notNull(),
    note: text().notNull().default(''),
    accountId: uuid()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    amount: bigint({ mode: 'number' }).notNull(),
    categoryId: uuid().references(() => category.id, { onDelete: 'cascade' }),
    transferId: uuid().references((): AnyPgColumn => transaction.id, { onDelete: 'cascade' }),
    toAccountId: uuid().references(() => account.id, { onDelete: 'cascade' }),
    toAmount: bigint({ mode: 'number' }),
    subscriptionId: uuid().references(() => subscription.id, { onDelete: 'set null' }),
    salaryId: uuid().references(() => salary.id, { onDelete: 'set null' }),
    scheduledFor: date({ mode: 'string' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('transaction_subscription_posting').on(table.subscriptionId, table.scheduledFor),
    uniqueIndex('transaction_salary_posting').on(table.salaryId, table.scheduledFor),
    index().on(table.userId, table.date),
    index().on(table.accountId),
    index().on(table.toAccountId),
    index().on(table.categoryId),
    index().on(table.transferId),
    check(
      'transaction_kind_columns',
      sql`case ${table.kind}
        when 'transfer' then ${table.toAccountId} is not null and ${table.toAmount} is not null and ${table.categoryId} is null
        when 'adjustment' then ${table.categoryId} is null and ${table.toAccountId} is null
        else ${table.categoryId} is not null and ${table.toAccountId} is null
      end`,
    ),
  ],
);

// A Debt is not an Account, and taking one on is not a Transaction (ADR 0001).
// `lender` is { preset } or { name, icon, color }; `admin_fee` is a Fee.
export const debt = pgTable(
  'debt',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    lender: jsonb()
      .$type<{ preset: string } | { name: string; icon: string; color: string }>()
      .notNull(),
    name: text().notNull(),
    currency: currency().notNull(),
    principal: bigint({ mode: 'number' }).notNull(),
    monthlyRateBasisPoints: integer().notNull(),
    adminFee: jsonb()
      .$type<{ kind: 'percent'; basisPoints: number } | { kind: 'fixed'; amount: number }>()
      .notNull(),
    monthlyFee: bigint({ mode: 'number' }).notNull(),
    tenor: integer().notNull(),
    dueDay: smallint().notNull(),
    start: date({ mode: 'string' }).notNull(),
    disbursedTo: uuid().references(() => account.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index().on(table.userId)],
);

// Deleting the payment Expense sets `paid_by` to null, so the Installment is
// unpaid again.
export const installment = pgTable(
  'installment',
  {
    id: uuid().primaryKey().defaultRandom(),
    debtId: uuid()
      .notNull()
      .references(() => debt.id, { onDelete: 'cascade' }),
    number: integer().notNull(),
    dueDate: date({ mode: 'string' }).notNull(),
    amount: bigint({ mode: 'number' }).notNull(),
    paidBy: uuid().references(() => transaction.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index().on(table.debtId), uniqueIndex().on(table.paidBy)],
);

export const schema = {
  user,
  session,
  authAccount,
  verification,
  apikey,
  passkey,
  category,
  userSettings,
  budget,
  account,
  exchangeRate,
  transaction,
  subscription,
  salary,
  debt,
  installment,
};
