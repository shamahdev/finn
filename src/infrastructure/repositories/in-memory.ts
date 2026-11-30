import { Effect, Layer, Option } from 'effect';

import { AccountRepository } from '../../application/account/account-repository';
import { CategoryRepository } from '../../application/category/category-repository';
import { ExchangeRateRepository } from '../../application/exchange-rate/exchange-rate-ports';
import { TransactionRepository } from '../../application/transaction/transaction-repository';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { AccountId } from '../../domain/account/account';
import type { Account, NewAccount } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import type { Category, NewCategory } from '../../domain/category/category';
import type { ExchangeRate } from '../../domain/exchange-rate/exchange-rate';
import { TransactionId, totalsByAccount } from '../../domain/transaction/transaction';
import type { NewTransaction, Transaction } from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';
import { defaultUserSettings } from '../../domain/user-settings/user-settings';
import type { UserSettings } from '../../domain/user-settings/user-settings';

const replace = <T extends { id: string }>(items: Array<T>, updated: T) => {
  items[items.findIndex((item) => item.id === updated.id)] = updated;
};

const removeFrom = <T extends { id: string }>(items: Array<T>, removed: T) => {
  items.splice(
    items.findIndex((item) => item.id === removed.id),
    1,
  );
};

export const makeInMemoryRepositories = () => {
  const categories: Array<Category> = [];
  const settings = new Map<string, UserSettings>();
  const accounts: Array<Account> = [];
  const exchangeRates: Array<ExchangeRate> = [];
  const transactions: Array<Transaction> = [];
  let nextId = 1;

  const insertCategory = (added: NewCategory): Category => {
    const category = { ...added, id: CategoryId.make(`category-${nextId++}`), hidden: false };
    categories.push(category);
    return category;
  };

  const insertTransaction = (added: NewTransaction): Transaction => {
    const transaction = { ...added, id: TransactionId.make(`transaction-${nextId++}`) };
    transactions.push(transaction);
    return transaction;
  };

  const layer = Layer.mergeAll(
    Layer.succeed(CategoryRepository, {
      addAll: (added) => Effect.sync(() => void added.forEach(insertCategory)),
      add: (added) => Effect.sync(() => insertCategory(added)),
      listFor: (userId) => Effect.sync(() => categories.filter((c) => c.userId === userId)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(categories.find((c) => c.userId === userId && c.id === id)),
        ),
      update: (updated) => Effect.sync(() => replace(categories, updated)),
      remove: (removed) => Effect.sync(() => removeFrom(categories, removed)),
    }),
    Layer.succeed(UserSettingsRepository, {
      save: (saved) => Effect.sync(() => void settings.set(saved.userId, saved)),
      get: (userId: UserId) =>
        Effect.sync(() => settings.get(userId) ?? defaultUserSettings(userId)),
    }),
    Layer.succeed(AccountRepository, {
      add: (added: NewAccount) =>
        Effect.sync(() => {
          const account = { ...added, id: AccountId.make(`account-${nextId++}`), archived: false };
          accounts.push(account);
          return account;
        }),
      listFor: (userId) => Effect.sync(() => accounts.filter((a) => a.userId === userId)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(accounts.find((a) => a.userId === userId && a.id === id)),
        ),
      update: (updated) => Effect.sync(() => replace(accounts, updated)),
      remove: (removed) => Effect.sync(() => removeFrom(accounts, removed)),
    }),
    Layer.succeed(TransactionRepository, {
      add: (added) => Effect.sync(() => insertTransaction(added)),
      update: (updated) => Effect.sync(() => replace(transactions, updated)),
      remove: (removed) => Effect.sync(() => removeFrom(transactions, removed)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(transactions.find((t) => t.userId === userId && t.id === id)),
        ),
      feeOf: (transfer) =>
        Effect.sync(() =>
          Option.fromNullishOr(
            transactions.find((t) => t.kind === 'expense' && t.transferId === transfer.id),
          ),
        ),
      listBetween: (userId, from, to) =>
        Effect.sync(() =>
          transactions
            .filter((t) => t.userId === userId && t.date >= from && t.date <= to)
            .sort((a, b) => b.date.localeCompare(a.date)),
        ),
      listForAccount: (accountId) =>
        Effect.sync(() =>
          transactions.filter(
            (t) =>
              t.accountId === accountId || (t.kind === 'transfer' && t.toAccountId === accountId),
          ),
        ),
      totalsByAccount: (userId) =>
        Effect.sync(() => totalsByAccount(transactions.filter((t) => t.userId === userId))),
      countInCategory: (categoryId) =>
        Effect.sync(
          () =>
            transactions.filter(
              (t) => (t.kind === 'expense' || t.kind === 'income') && t.categoryId === categoryId,
            ).length,
        ),
      moveToCategory: (from, to) =>
        Effect.sync(() => {
          transactions.forEach((t, index) => {
            if ((t.kind === 'expense' || t.kind === 'income') && t.categoryId === from) {
              transactions[index] = { ...t, categoryId: to };
            }
          });
        }),
    }),
    Layer.succeed(ExchangeRateRepository, {
      save: (rate) =>
        Effect.sync(() => {
          if (!exchangeRates.some((r) => r.date === rate.date)) {
            exchangeRates.push(rate);
          }
        }),
      latest: () =>
        Effect.sync(() =>
          Option.fromNullishOr([...exchangeRates].sort((a, b) => b.date.localeCompare(a.date))[0]),
        ),
    }),
  );

  return { categories, settings, accounts, exchangeRates, transactions, insertTransaction, layer };
};
