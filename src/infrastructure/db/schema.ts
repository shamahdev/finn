import { sql } from 'drizzle-orm';
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const uuidPrimaryKey = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const timestamps = {
  createdAt: integer({ mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer({ mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
};

// Better Auth tables. Its "account" model is renamed to auth_account so it
// cannot be confused with an Account (see GLOSSARY.md).
export const user = sqliteTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
  image: text(),
  ...timestamps,
});

export const session = sqliteTable(
  'session',
  {
    id: text().primaryKey(),
    expiresAt: integer({ mode: 'timestamp_ms' }).notNull(),
    token: text().notNull().unique(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [index('session_user_id_idx').on(table.userId)],
);

export const authAccount = sqliteTable(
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
    accessTokenExpiresAt: integer({ mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer({ mode: 'timestamp_ms' }),
    scope: text(),
    password: text(),
    ...timestamps,
  },
  (table) => [index('auth_account_user_id_idx').on(table.userId)],
);

export const verification = sqliteTable(
  'verification',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: integer({ mode: 'timestamp_ms' }).notNull(),
    ...timestamps,
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

// Better Auth's API-key plugin. A row is a Personal key; `key` holds only its hash.
export const apikey = sqliteTable(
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
    lastRefillAt: integer({ mode: 'timestamp_ms' }),
    enabled: integer({ mode: 'boolean' }).default(true),
    rateLimitEnabled: integer({ mode: 'boolean' }).default(true),
    rateLimitTimeWindow: integer(),
    rateLimitMax: integer(),
    requestCount: integer().default(0),
    remaining: integer(),
    lastRequest: integer({ mode: 'timestamp_ms' }),
    expiresAt: integer({ mode: 'timestamp_ms' }),
    createdAt: integer({ mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer({ mode: 'timestamp_ms' }).notNull(),
    permissions: text(),
    metadata: text(),
  },
  (table) => [
    index('apikey_reference_id_idx').on(table.referenceId),
    index('apikey_key_idx').on(table.key),
    index('apikey_config_id_idx').on(table.configId),
  ],
);

// Better Auth's passkey plugin: one row per registered passkey.
export const passkey = sqliteTable(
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
    backedUp: integer({ mode: 'boolean' }).notNull(),
    transports: text(),
    createdAt: integer({ mode: 'timestamp_ms' }),
    aaguid: text(),
  },
  (table) => [
    index('passkey_user_id_idx').on(table.userId),
    index('passkey_credential_id_idx').on(table.credentialID),
  ],
);

const categoryKinds = ['expense', 'income'] as const;

export const category = sqliteTable(
  'category',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    parentId: text().references((): AnySQLiteColumn => category.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    kind: text({ enum: categoryKinds }).notNull(),
    system: integer({ mode: 'boolean' }).notNull().default(false),
    hidden: integer({ mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index('category_user_id_idx').on(table.userId),
    index('category_parent_id_idx').on(table.parentId),
  ],
);

const currencies = ['IDR', 'USD'] as const;

export const userSettings = sqliteTable(
  'user_settings',
  {
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    currency: text({ enum: currencies }).notNull(),
    periodStartDay: integer().notNull(),
    budgetWarningThreshold: integer().notNull().default(80),
    ...timestamps,
  },
  (table) => [
    check('period_start_day_range', sql`${table.periodStartDay} between 1 and 31`),
    check('budget_warning_threshold_range', sql`${table.budgetWarningThreshold} between 1 and 100`),
  ],
);

// Effective-from Period entries (ADR 0006). Null amount/currency marks a removal.
export const budget = sqliteTable(
  'budget',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    categoryId: text()
      .notNull()
      .references(() => category.id, { onDelete: 'cascade' }),
    effectiveFrom: text().notNull(),
    currency: text({ enum: currencies }),
    amount: integer(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('budget_category_effective_from').on(table.categoryId, table.effectiveFrom),
    index('budget_user_id_idx').on(table.userId),
    check(
      'budget_amount_and_currency',
      sql`(${table.amount} is null and ${table.currency} is null) or (${table.amount} is not null and ${table.amount} > 0 and ${table.currency} is not null)`,
    ),
  ],
);

// Amounts are integers in the currency's minor unit (ADR 0005).
export const account = sqliteTable(
  'account',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    preset: text(),
    icon: text().notNull(),
    color: text().notNull(),
    currency: text({ enum: currencies }).notNull(),
    startingBalance: integer().notNull().default(0),
    archived: integer({ mode: 'boolean' }).notNull().default(false),
    isDefaultExpense: integer({ mode: 'boolean' }).notNull().default(false),
    isDefaultIncome: integer({ mode: 'boolean' }).notNull().default(false),
    accountNumber: text(),
    label: text(),
    sortOrder: integer().notNull().default(0),
    ...timestamps,
  },
  (table) => [index('account_user_id_idx').on(table.userId)],
);

// Shared by all Users. One row per date that Frankfurter published.
export const exchangeRate = sqliteTable('exchange_rate', {
  date: text().primaryKey(),
  idrPerUsd: real().notNull(),
  createdAt: integer({ mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

const frequencyUnits = ['day', 'week', 'month', 'year'] as const;

// `tax` is { kind: 'percent', basisPoints } or { kind: 'fixed', amount }.
export const subscription = sqliteTable(
  'subscription',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    accountId: text()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    categoryId: text()
      .notNull()
      .references(() => category.id),
    currency: text({ enum: currencies }).notNull(),
    basePrice: integer().notNull(),
    tax: text({ mode: 'json' })
      .$type<{ kind: 'percent'; basisPoints: number } | { kind: 'fixed'; amount: number }>()
      .notNull(),
    frequencyUnit: text({ enum: frequencyUnits }).notNull(),
    frequencyEvery: integer().notNull(),
    start: text().notNull(),
    end: text(),
    pausedUntil: text(),
    postedThrough: text().notNull(),
    ...timestamps,
  },
  (table) => [
    index('subscription_user_id_idx').on(table.userId),
    index('subscription_posted_through_idx').on(table.postedThrough),
  ],
);

// `amount` is take-home pay. `posted_through` is a scheduled date, before
// any move to the Friday before a weekend.
export const salary = sqliteTable(
  'salary',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    accountId: text()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    currency: text({ enum: currencies }).notNull(),
    amount: integer().notNull(),
    frequencyUnit: text({ enum: frequencyUnits }).notNull(),
    frequencyEvery: integer().notNull(),
    start: text().notNull(),
    end: text(),
    moveWeekendToFriday: integer({ mode: 'boolean' }).notNull().default(true),
    postedThrough: text().notNull(),
    ...timestamps,
  },
  (table) => [
    index('salary_user_id_idx').on(table.userId),
    index('salary_posted_through_idx').on(table.postedThrough),
  ],
);

const transactionKinds = ['expense', 'income', 'transfer', 'adjustment'] as const;

// One row per Transaction (GLOSSARY). `amount` leaves or enters `account_id`;
// a Transfer also puts `to_amount` into `to_account_id`. An Adjustment's
// amount is signed. A Transfer fee is an Expense whose `transfer_id` points at
// its Transfer.
export const transaction = sqliteTable(
  'transaction',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text({ enum: transactionKinds }).notNull(),
    date: text().notNull(),
    note: text().notNull().default(''),
    accountId: text()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    amount: integer().notNull(),
    categoryId: text().references(() => category.id, { onDelete: 'cascade' }),
    transferId: text().references((): AnySQLiteColumn => transaction.id, { onDelete: 'cascade' }),
    toAccountId: text().references(() => account.id, { onDelete: 'cascade' }),
    toAmount: integer(),
    subscriptionId: text().references(() => subscription.id, { onDelete: 'set null' }),
    salaryId: text().references(() => salary.id, { onDelete: 'set null' }),
    scheduledFor: text(),
    // Whether Finn recorded it, such as a Subscription's Expense.
    generated: integer({ mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('transaction_subscription_posting').on(table.subscriptionId, table.scheduledFor),
    uniqueIndex('transaction_salary_posting').on(table.salaryId, table.scheduledFor),
    index('transaction_user_id_date_idx').on(table.userId, table.date),
    index('transaction_account_id_idx').on(table.accountId),
    index('transaction_to_account_id_idx').on(table.toAccountId),
    index('transaction_category_id_idx').on(table.categoryId),
    index('transaction_transfer_id_idx').on(table.transferId),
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

// An Expense or Income that a User records again by choosing its dates.
export const template = sqliteTable(
  'template',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    kind: text({ enum: categoryKinds }).notNull(),
    accountId: text()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    categoryId: text()
      .notNull()
      .references(() => category.id),
    amount: integer().notNull(),
    note: text().notNull().default(''),
    ...timestamps,
  },
  (table) => [index('template_user_id_idx').on(table.userId)],
);

// Which Transaction holds each imported Statement row (ADR 0009). A Transfer can
// hold one row from each of its two Accounts.
export const statementRow = sqliteTable(
  'statement_row',
  {
    accountId: text()
      .notNull()
      .references(() => account.id, { onDelete: 'cascade' }),
    key: text().notNull(),
    transactionId: text()
      .notNull()
      .references(() => transaction.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.key] }),
    index('statement_row_transaction_id_idx').on(table.transactionId),
  ],
);

// A Debt is not an Account, and taking one on is not a Transaction (ADR 0001).
// `lender` is { preset } or { name, icon, color }; `admin_fee` is a Fee.
export const debt = sqliteTable(
  'debt',
  {
    id: uuidPrimaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Older rows can hold a custom Lender or a preset that Finn no longer offers.
    lender: text({ mode: 'json' })
      .$type<{ preset: string } | { name: string; icon: string; color: string }>()
      .notNull(),
    name: text().notNull(),
    label: text(),
    currency: text({ enum: currencies }).notNull(),
    // The next four hold the terms of Debts added before Finn stopped
    // calculating Installments. Nothing reads them.
    principal: integer().notNull(),
    monthlyRateBasisPoints: integer().notNull(),
    adminFee: text({ mode: 'json' })
      .$type<{ kind: 'percent'; basisPoints: number } | { kind: 'fixed'; amount: number }>()
      .notNull(),
    monthlyFee: integer().notNull(),
    tenor: integer().notNull(),
    dueDay: integer().notNull(),
    minimumPercent: integer(),
    start: text().notNull(),
    disbursedTo: text().references(() => account.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index('debt_user_id_idx').on(table.userId)],
);

// Deleting the payment Expense sets `paid_by` to null, so the Installment is
// unpaid again.
export const installment = sqliteTable(
  'installment',
  {
    id: uuidPrimaryKey(),
    debtId: text()
      .notNull()
      .references(() => debt.id, { onDelete: 'cascade' }),
    number: integer().notNull(),
    dueDate: text().notNull(),
    amount: integer().notNull(),
    paidBy: text().references(() => transaction.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('installment_debt_id_idx').on(table.debtId),
    uniqueIndex('installment_paid_by_unique').on(table.paidBy),
  ],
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
  template,
  statementRow,
  subscription,
  salary,
  debt,
  installment,
};
