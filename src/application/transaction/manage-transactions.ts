import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import type { CategoryId } from '../../domain/category/category';
import { periodNamed, periodOf } from '../../domain/period/period';
import { addDays } from '../../domain/schedule/recurrence';
import { summarizePeriod } from '../../domain/transaction/period-summary';
import { InvalidTransaction, TransactionNotFound } from '../../domain/transaction/transaction';
import type { Transaction, TransactionId } from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';
import { findOwnedAccount, listAccounts } from '../account/manage-accounts';
import { CategoryRepository } from '../category/category-repository';
import { findSystemCategory } from '../category/manage-categories';
import { mergeUnpaidParts } from '../debt/merge-unpaid-parts';
import { UserSettingsRepository } from '../user-settings/user-settings-repository';
import { TransactionRepository } from './transaction-repository';

type Common = { readonly date: string; readonly note: string };

export type TransactionInput =
  | (Common & {
      readonly kind: 'expense' | 'income';
      readonly accountId: AccountId;
      readonly categoryId: CategoryId;
      readonly amount: number;
    })
  | (Common & {
      readonly kind: 'transfer';
      readonly accountId: AccountId;
      readonly toAccountId: AccountId;
      readonly amount: number;
      // Required when the two Accounts' currencies differ.
      readonly toAmount?: number | undefined;
      readonly fee: number;
    })
  | (Common & { readonly kind: 'adjustment'; readonly amount: number });

export type CategorizedInput = Omit<
  Extract<TransactionInput, { readonly kind: 'expense' | 'income' }>,
  'date'
>;

const maxDates = 366;

const invalid = (reason: string) => Effect.fail(new InvalidTransaction({ reason }));

const findOwnedTransaction = Effect.fn('findOwnedTransaction')(function* (
  userId: UserId,
  id: TransactionId,
) {
  const transactions = yield* TransactionRepository;
  const found = yield* transactions.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new TransactionNotFound()),
    onSome: Effect.succeed,
  });
});

// A new Transaction needs an Account the User can pick; an edit may keep an
// Account that has since been archived.
const usableAccount = Effect.fn('usableAccount')(function* (
  userId: UserId,
  id: AccountId,
  keeping: ReadonlyArray<AccountId>,
) {
  const account = yield* findOwnedAccount(userId, id);
  if (account.archived && !keeping.includes(id)) {
    return yield* invalid(`${account.name} is archived. Restore it to record Transactions.`);
  }
  return account;
});

const usableCategory = Effect.fn('usableCategory')(function* (
  userId: UserId,
  id: CategoryId,
  kind: 'expense' | 'income',
) {
  const categories = yield* CategoryRepository;
  const category = yield* categories.find(userId, id);
  if (Option.isNone(category) || category.value.kind !== kind) {
    return yield* invalid(`Choose an ${kind} Category.`);
  }
  return category.value;
});

const positive = (amount: number) =>
  amount > 0 ? Effect.void : invalid('Enter an amount above zero.');

// Fails unless a new Expense or Income with these details could be recorded.
export const checkCategorized = Effect.fn('checkCategorized')(function* (
  userId: UserId,
  input: Omit<CategorizedInput, 'note'>,
) {
  yield* positive(input.amount);
  yield* usableAccount(userId, input.accountId, []);
  yield* usableCategory(userId, input.categoryId, input.kind);
});

const accountsOf = (transaction: Transaction | undefined): ReadonlyArray<AccountId> =>
  transaction === undefined
    ? []
    : transaction.kind === 'transfer'
      ? [transaction.accountId, transaction.toAccountId]
      : [transaction.accountId];

// Builds the stored form of a categorized or transfer input, and the fee
// Expense a Transfer needs.
const prepare = Effect.fn('prepareTransaction')(function* (
  userId: UserId,
  input: Exclude<TransactionInput, { kind: 'adjustment' }>,
  existing: Transaction | undefined,
) {
  const keeping = accountsOf(existing);
  yield* positive(input.amount);
  const account = yield* usableAccount(userId, input.accountId, keeping);

  if (input.kind !== 'transfer') {
    yield* usableCategory(userId, input.categoryId, input.kind);
    return {
      transaction: {
        kind: input.kind,
        userId,
        date: input.date,
        note: input.note,
        accountId: account.id,
        amount: input.amount,
        categoryId: input.categoryId,
        transferId: null,
        generated: false,
      },
      fee: 0,
    } as const;
  }

  const toAccount = yield* usableAccount(userId, input.toAccountId, keeping);
  if (toAccount.id === account.id) {
    return yield* invalid('Choose two different Accounts.');
  }
  const toAmount = account.currency === toAccount.currency ? input.amount : input.toAmount;
  if (toAmount === undefined || toAmount <= 0) {
    return yield* invalid(`Enter the amount ${toAccount.name} received.`);
  }
  if (input.fee < 0) {
    return yield* invalid('A fee cannot be below zero.');
  }
  return {
    transaction: {
      kind: 'transfer',
      userId,
      date: input.date,
      note: input.note,
      accountId: account.id,
      amount: input.amount,
      toAccountId: toAccount.id,
      toAmount,
    },
    fee: input.fee,
  } as const;
});

// Keeps a Transfer's fee Expense in step with the Transfer: on the sending
// Account, on the same date, in "Admin Fees".
const syncFee = Effect.fn('syncTransferFee')(function* (transfer: Transaction, fee: number) {
  const transactions = yield* TransactionRepository;
  if (transfer.kind !== 'transfer') {
    return;
  }
  const existing = yield* transactions.feeOf(transfer);
  if (fee === 0) {
    if (Option.isSome(existing)) {
      yield* transactions.remove(existing.value);
    }
    return;
  }
  const adminFees = yield* findSystemCategory(transfer.userId, 'Admin Fees', 'expense');
  const feeExpense = {
    kind: 'expense',
    userId: transfer.userId,
    date: transfer.date,
    note: 'Transfer fee',
    accountId: transfer.accountId,
    amount: fee,
    categoryId: adminFees.id,
    transferId: transfer.id,
    generated: true,
  } as const;
  yield* Option.isSome(existing)
    ? transactions.update({ ...feeExpense, id: existing.value.id })
    : transactions.add(feeExpense);
});

export const recordTransaction = Effect.fn('recordTransaction')(function* (
  userId: UserId,
  input: Exclude<TransactionInput, { kind: 'adjustment' }>,
) {
  const transactions = yield* TransactionRepository;
  const prepared = yield* prepare(userId, input, undefined);
  const saved = yield* transactions.add(prepared.transaction);
  yield* syncFee(saved, prepared.fee);
  return saved;
});

// Records the same Expense or Income once on each date.
export const recordOnDates = Effect.fn('recordOnDates')(function* (
  userId: UserId,
  input: CategorizedInput,
  dates: ReadonlyArray<string>,
) {
  const transactions = yield* TransactionRepository;
  const days = [...new Set(dates)];
  if (days.length === 0 || days.length > maxDates) {
    return yield* invalid(`Choose between 1 and ${maxDates} days.`);
  }
  yield* checkCategorized(userId, input);
  yield* transactions.addAll(
    days.map((date) => ({ ...input, userId, date, transferId: null, generated: false })),
  );
  return { recorded: days.length };
});

// Records the Adjustment that brings the Account's Balance to `balance`.
export const adjustBalance = Effect.fn('adjustBalance')(function* (
  userId: UserId,
  input: Common & { readonly accountId: AccountId; readonly balance: number },
) {
  const transactions = yield* TransactionRepository;
  const account = yield* usableAccount(userId, input.accountId, []);
  const current = (yield* listAccounts(userId)).find((a) => a.id === account.id);
  const change = input.balance - (current?.balance ?? account.startingBalance);
  if (change === 0) {
    return yield* invalid(`${account.name} already has that Balance.`);
  }
  return yield* transactions.add({
    kind: 'adjustment',
    userId,
    date: input.date,
    note: input.note,
    accountId: account.id,
    amount: change,
  });
});

export const editTransaction = Effect.fn('editTransaction')(function* (
  userId: UserId,
  id: TransactionId,
  input: TransactionInput,
) {
  const transactions = yield* TransactionRepository;
  const existing = yield* findOwnedTransaction(userId, id);
  if (existing.kind !== input.kind) {
    return yield* invalid('A Transaction cannot change its kind. Delete it and record a new one.');
  }
  if (existing.kind === 'expense' && existing.transferId !== null) {
    return yield* invalid('Edit the Transfer to change its fee.');
  }
  if (input.kind === 'adjustment') {
    if (existing.kind !== 'adjustment' || input.amount === 0) {
      return yield* invalid('Enter a change other than zero.');
    }
    yield* transactions.update({
      ...existing,
      date: input.date,
      note: input.note,
      amount: input.amount,
    });
    return;
  }
  const prepared = yield* prepare(userId, input, existing);
  const origin =
    existing.kind === 'expense' || existing.kind === 'income'
      ? { posting: existing.posting, generated: existing.generated }
      : {};
  const updated =
    prepared.transaction.kind === 'transfer'
      ? { ...prepared.transaction, id: existing.id }
      : { ...prepared.transaction, id: existing.id, ...origin };
  yield* transactions.update(updated);
  yield* syncFee(updated, prepared.fee);
});

export const deleteTransaction = Effect.fn('deleteTransaction')(function* (
  userId: UserId,
  id: TransactionId,
) {
  const transactions = yield* TransactionRepository;
  const existing = yield* findOwnedTransaction(userId, id);
  if (existing.kind === 'expense' && existing.transferId !== null) {
    return yield* invalid('Edit the Transfer to remove its fee.');
  }
  yield* syncFee(existing, 0);
  yield* transactions.remove(existing);
  if (existing.kind === 'expense') {
    yield* mergeUnpaidParts(userId);
  }
});

// The Period named `key` (YYYY-MM), or the one containing `today`.
export const periodView = Effect.fn('periodView')(function* (
  userId: UserId,
  key: string | undefined,
  today: string,
) {
  const settings = yield* UserSettingsRepository;
  const transactions = yield* TransactionRepository;
  const { periodStartDay, currency: defaultCurrency } = yield* settings.get(userId);
  const period = key ? periodNamed(key, periodStartDay) : periodOf(today, periodStartDay);
  const [accounts, inPeriod] = yield* Effect.all(
    [listAccounts(userId), transactions.listBetween(userId, period.start, period.end)],
    { concurrency: 'unbounded' },
  );
  const currencyOf = (accountId: AccountId) =>
    accounts.find((a) => a.id === accountId)?.currency ?? 'IDR';
  return {
    period,
    periodStartDay,
    defaultCurrency,
    transactions: inPeriod,
    totals: summarizePeriod(inPeriod, currencyOf),
  };
});

// Categories the User picked in the last 90 days, most used first.
export const recentCategories = Effect.fn('recentCategories')(function* (
  userId: UserId,
  today: string,
) {
  const transactions = yield* TransactionRepository;
  return yield* transactions.categoriesByUse(userId, addDays(today, -90));
});
