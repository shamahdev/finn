import { Effect, Layer, Option } from 'effect';

import { AccountRepository } from '../../application/account/account-repository';
import { CategoryRepository } from '../../application/category/category-repository';
import { ExchangeRateRepository } from '../../application/exchange-rate/exchange-rate-ports';
import { UserSettingsRepository } from '../../application/user-settings/user-settings-repository';
import { AccountId } from '../../domain/account/account';
import type { Account, NewAccount } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import type { ExchangeRate } from '../../domain/exchange-rate/exchange-rate';
import type { Category, NewCategory } from '../../domain/category/category';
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
  // The Category of each Transaction, until Transactions have their own store.
  const transactionCategories: Array<CategoryId> = [];
  const settings = new Map<string, UserSettings>();
  const accounts: Array<Account> = [];
  const exchangeRates: Array<ExchangeRate> = [];
  // The Account and amount of each Transaction, until Transactions have their own store.
  const accountTransactions: Array<{ accountId: AccountId; amount: number }> = [];
  let nextId = 1;

  const insertCategory = (added: NewCategory): Category => {
    const category = { ...added, id: CategoryId.make(`category-${nextId++}`), hidden: false };
    categories.push(category);
    return category;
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
      countTransactions: (category) =>
        Effect.sync(() => transactionCategories.filter((id) => id === category.id).length),
      moveTransactions: (from, to) =>
        Effect.sync(() => {
          transactionCategories.forEach((id, index) => {
            if (id === from.id) {
              transactionCategories[index] = to.id;
            }
          });
        }),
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
      transactionTotals: () =>
        Effect.sync(() => {
          const totals = new Map<AccountId, number>();
          for (const { accountId, amount } of accountTransactions) {
            totals.set(accountId, (totals.get(accountId) ?? 0) + amount);
          }
          return totals;
        }),
      removeTransactions: (account) =>
        Effect.sync(() => {
          const kept = accountTransactions.filter((t) => t.accountId !== account.id);
          accountTransactions.splice(0, accountTransactions.length, ...kept);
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

  return {
    categories,
    transactionCategories,
    settings,
    accounts,
    accountTransactions,
    exchangeRates,
    layer,
  };
};
