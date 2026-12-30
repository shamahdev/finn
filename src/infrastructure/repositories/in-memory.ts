import { Effect, Layer, Option } from 'effect';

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
import { AccountId } from '../../domain/account/account';
import type { Account, NewAccount } from '../../domain/account/account';
import { BudgetEntryId } from '../../domain/budget/budget';
import type { BudgetEntry } from '../../domain/budget/budget';
import { CategoryId } from '../../domain/category/category';
import type { Category, NewCategory } from '../../domain/category/category';
import { DebtId, InstallmentId } from '../../domain/debt/debt';
import type { DebtWithInstallments } from '../../domain/debt/debt';
import type { ExchangeRate } from '../../domain/exchange-rate/exchange-rate';
import { SalaryId } from '../../domain/salary/salary';
import type { Salary } from '../../domain/salary/salary';
import { SubscriptionId } from '../../domain/subscription/subscription';
import type { Subscription } from '../../domain/subscription/subscription';
import { TemplateId } from '../../domain/template/template';
import type { Template } from '../../domain/template/template';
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

const countOwnedBy = (rows: ReadonlyArray<{ userId: UserId }>, userId: UserId) =>
  rows.filter((row) => row.userId === userId).length;

const removeOwnedBy = <T extends { userId: UserId }>(items: Array<T>, userId: UserId) => {
  items.splice(0, items.length, ...items.filter((item) => item.userId !== userId));
};

const emptyReads = () => ({
  categories: 0,
  budgets: 0,
  settings: 0,
  accounts: 0,
  transactions: 0,
  totalsByAccount: 0,
  subscriptions: 0,
  salaries: 0,
  debts: 0,
  exchangeRatesLatest: 0,
  exchangeRatesOnOrBefore: 0,
});

export const makeInMemoryRepositories = () => {
  const categories: Array<Category> = [];
  const settings = new Map<string, UserSettings>();
  const budgets: Array<BudgetEntry> = [];
  const accounts: Array<Account> = [];
  const exchangeRates: Array<ExchangeRate> = [];
  const transactions: Array<Transaction> = [];
  const subscriptions: Array<Subscription> = [];
  const salaries: Array<Salary> = [];
  const debts: Array<DebtWithInstallments> = [];
  const templates: Array<Template> = [];
  const statementRows: Array<{ accountId: AccountId; key: string; transactionId: TransactionId }> =
    [];
  let nextId = 1;

  const reads = emptyReads();
  const resetReads = () => Object.assign(reads, emptyReads());

  const insertCategory = (added: NewCategory): Category => {
    const id = added.id ?? CategoryId.make(`category-${nextId++}`);
    const existing = categories.find((c) => c.id === id);
    if (existing) {
      return existing;
    }
    const category = { ...added, id, hidden: false };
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
      listFor: (userId) =>
        Effect.sync(() => {
          reads.categories += 1;
          return categories.filter((c) => c.userId === userId);
        }),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(categories.find((c) => c.userId === userId && c.id === id)),
        ),
      countChildren: (parentId) =>
        Effect.sync(() => categories.filter((c) => c.parentId === parentId).length),
      update: (updated) => Effect.sync(() => replace(categories, updated)),
      remove: (removed) =>
        Effect.sync(() => {
          removeFrom(categories, removed);
          for (let i = budgets.length - 1; i >= 0; i--) {
            if (budgets[i].categoryId === removed.id) {
              budgets.splice(i, 1);
            }
          }
        }),
    }),
    Layer.succeed(BudgetRepository, {
      listFor: (userId) =>
        Effect.sync(() => {
          reads.budgets += 1;
          return budgets
            .filter((b) => b.userId === userId)
            .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
        }),
      upsert: (entry) =>
        Effect.sync(() => {
          const existingIndex = budgets.findIndex(
            (b) => b.categoryId === entry.categoryId && b.effectiveFrom === entry.effectiveFrom,
          );
          if (existingIndex >= 0) {
            const updated: BudgetEntry = {
              ...budgets[existingIndex],
              name: entry.name,
              amount: entry.amount,
              currency: entry.currency,
            };
            budgets[existingIndex] = updated;
            return updated;
          }
          const created: BudgetEntry = {
            ...entry,
            id: BudgetEntryId.make(`budget-${nextId++}`),
          };
          budgets.push(created);
          return created;
        }),
    }),
    Layer.succeed(UserSettingsRepository, {
      save: (saved) => Effect.sync(() => void settings.set(saved.userId, saved)),
      get: (userId: UserId) =>
        Effect.sync(() => {
          reads.settings += 1;
          return settings.get(userId) ?? defaultUserSettings(userId);
        }),
    }),
    Layer.succeed(AccountRepository, {
      add: (added: NewAccount) =>
        Effect.sync(() => {
          const maxOrder = accounts
            .filter((a) => a.userId === added.userId)
            .reduce((max, a) => Math.max(max, a.sortOrder), -1);
          const account = {
            ...added,
            id: AccountId.make(`account-${nextId++}`),
            archived: false,
            sortOrder: maxOrder + 1,
          };
          accounts.push(account);
          return account;
        }),
      addIfAbsent: (added: Account) =>
        Effect.sync(() => {
          if (!accounts.some((a) => a.id === added.id)) {
            accounts.push(added);
          }
        }),
      listFor: (userId) =>
        Effect.sync(() => {
          reads.accounts += 1;
          return accounts
            .filter((a) => a.userId === userId)
            .sort((a, b) => a.sortOrder - b.sortOrder);
        }),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(accounts.find((a) => a.userId === userId && a.id === id)),
        ),
      update: (updated) => Effect.sync(() => replace(accounts, updated)),
      reorder: (userId, orderedIds) =>
        Effect.sync(() => {
          const orderById = new Map(orderedIds.map((id, index) => [id, index]));
          for (let i = 0; i < accounts.length; i++) {
            const current = accounts[i];
            const nextOrder = orderById.get(current.id);
            if (current.userId === userId && nextOrder !== undefined) {
              accounts[i] = { ...current, sortOrder: nextOrder };
            }
          }
        }),
      clearDefaults: (userId, defaults) =>
        Effect.sync(() => {
          for (let i = 0; i < accounts.length; i++) {
            const current = accounts[i];
            if (current.userId !== userId) {
              continue;
            }
            accounts[i] = {
              ...current,
              isDefaultExpense: defaults.expense ? false : current.isDefaultExpense,
              isDefaultIncome: defaults.income ? false : current.isDefaultIncome,
            };
          }
        }),
      remove: (removed) => Effect.sync(() => removeFrom(accounts, removed)),
    }),
    Layer.succeed(TransactionRepository, {
      add: (added) => Effect.sync(() => insertTransaction(added)),
      addAll: (added) => Effect.sync(() => void added.forEach(insertTransaction)),
      addPosting: (added) =>
        Effect.sync(() => {
          const posting = 'posting' in added ? added.posting : null;
          const posted = transactions.some(
            (t) =>
              'posting' in t &&
              t.posting?.sourceId === posting?.sourceId &&
              t.posting?.scheduledFor === posting?.scheduledFor,
          );
          if (!posted) {
            insertTransaction(added);
          }
          return !posted;
        }),
      update: (updated) => Effect.sync(() => replace(transactions, updated)),
      remove: (removed) =>
        Effect.sync(() => {
          removeFrom(transactions, removed);
          debts.forEach((debt, index) => {
            debts[index] = {
              ...debt,
              installments: debt.installments.map((i) =>
                i.paidBy === removed.id ? { ...i, paidBy: null } : i,
              ),
            };
          });
        }),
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
        Effect.sync(() => {
          reads.transactions += 1;
          return transactions
            .filter((t) => t.userId === userId && t.date >= from && t.date <= to)
            .sort((a, b) => b.date.localeCompare(a.date));
        }),
      listForAccount: (accountId) =>
        Effect.sync(() =>
          transactions.filter(
            (t) =>
              t.accountId === accountId || (t.kind === 'transfer' && t.toAccountId === accountId),
          ),
        ),
      totalsByAccount: (userId) =>
        Effect.sync(() => {
          reads.totalsByAccount += 1;
          return totalsByAccount(transactions.filter((t) => t.userId === userId));
        }),
      categoriesByUse: (userId, from) =>
        Effect.sync(() => {
          const uses = new Map<CategoryId, number>();
          for (const t of transactions) {
            if (
              (t.kind === 'expense' || t.kind === 'income') &&
              t.userId === userId &&
              t.date >= from &&
              !t.generated &&
              t.transferId === null
            ) {
              uses.set(t.categoryId, (uses.get(t.categoryId) ?? 0) + 1);
            }
          }
          return [...uses].sort(([, a], [, b]) => b - a).map(([id]) => id);
        }),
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
    Layer.succeed(StatementRepository, {
      importedRows: (accountId) =>
        Effect.sync(
          () =>
            new Map(
              statementRows.flatMap((row) =>
                row.accountId === accountId && transactions.some((t) => t.id === row.transactionId)
                  ? [[row.key, row.transactionId] as const]
                  : [],
              ),
            ),
        ),
      save: ({ accountId, added, linked, startingBalance }) =>
        Effect.sync(() => {
          for (const { key, transaction } of added) {
            const { id } = insertTransaction(transaction);
            statementRows.push({ accountId, key, transactionId: id });
          }
          statementRows.push(...linked.map((row) => ({ ...row, accountId })));
          const saved = accounts.find((a) => a.id === accountId);
          if (saved) {
            replace(accounts, { ...saved, startingBalance });
          }
        }),
    }),
    Layer.succeed(SubscriptionRepository, {
      add: (added) =>
        Effect.sync(() => {
          const created = { ...added, id: SubscriptionId.make(`subscription-${nextId++}`) };
          subscriptions.push(created);
          return created;
        }),
      update: (updated) => Effect.sync(() => replace(subscriptions, updated)),
      remove: (removed) =>
        Effect.sync(() => {
          removeFrom(subscriptions, removed);
          transactions.forEach((t, index) => {
            if ('posting' in t && t.posting?.sourceId === removed.id) {
              transactions[index] = { ...t, posting: null };
            }
          });
        }),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(subscriptions.find((s) => s.userId === userId && s.id === id)),
        ),
      listFor: (userId) =>
        Effect.sync(() => {
          reads.subscriptions += 1;
          return subscriptions.filter((s) => s.userId === userId);
        }),
      listDue: (today) =>
        Effect.sync(() =>
          subscriptions.filter(
            (s) =>
              s.postedThrough <= today &&
              (s.end === null || s.end > s.postedThrough) &&
              (s.pausedUntil === null || s.pausedUntil < today),
          ),
        ),
      countInCategory: (categoryId) =>
        Effect.sync(() => subscriptions.filter((s) => s.categoryId === categoryId).length),
      moveToCategory: (from, to) =>
        Effect.sync(() => {
          subscriptions.forEach((s, index) => {
            if (s.categoryId === from) {
              subscriptions[index] = { ...s, categoryId: to };
            }
          });
        }),
    }),
    Layer.succeed(SalaryRepository, {
      add: (added) =>
        Effect.sync(() => {
          const created = { ...added, id: SalaryId.make(`salary-${nextId++}`) };
          salaries.push(created);
          return created;
        }),
      update: (updated) => Effect.sync(() => replace(salaries, updated)),
      remove: (removed) =>
        Effect.sync(() => {
          removeFrom(salaries, removed);
          transactions.forEach((t, index) => {
            if ('posting' in t && t.posting?.sourceId === removed.id) {
              transactions[index] = { ...t, posting: null };
            }
          });
        }),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(salaries.find((s) => s.userId === userId && s.id === id)),
        ),
      listFor: (userId) =>
        Effect.sync(() => {
          reads.salaries += 1;
          return salaries.filter((s) => s.userId === userId);
        }),
      listDue: (today) =>
        Effect.sync(() =>
          salaries.filter(
            (s) => s.postedThrough <= today && (s.end === null || s.end > s.postedThrough),
          ),
        ),
    }),
    Layer.succeed(DebtRepository, {
      add: (added, installments) =>
        Effect.sync(() => {
          const id = DebtId.make(`debt-${nextId++}`);
          const created = {
            ...added,
            id,
            installments: installments.map((i) => ({
              ...i,
              id: InstallmentId.make(`installment-${nextId++}`),
              debtId: id,
            })),
          };
          debts.push(created);
          return created;
        }),
      update: (updated, installments) =>
        Effect.sync(() => {
          const index = debts.findIndex((d) => d.id === updated.id);
          const paid = debts[index]?.installments.filter((i) => i.paidBy !== null) ?? [];
          debts[index] = {
            ...updated,
            installments: [
              ...paid,
              ...installments.map((i) => ({
                ...i,
                id: InstallmentId.make(`installment-${nextId++}`),
                debtId: updated.id,
              })),
            ].sort((a, b) => a.number - b.number),
          };
        }),
      remove: (removed) => Effect.sync(() => removeFrom(debts, removed)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(debts.find((d) => d.userId === userId && d.id === id)),
        ),
      findByInstallment: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(
            debts.find((d) => d.userId === userId && d.installments.some((i) => i.id === id)),
          ),
        ),
      listFor: (userId) =>
        Effect.sync(() => {
          reads.debts += 1;
          return debts.filter((d) => d.userId === userId);
        }),
      markPaid: (id, by) =>
        Effect.sync(() => {
          debts.forEach((debt, index) => {
            debts[index] = {
              ...debt,
              installments: debt.installments.map((i) => (i.id === id ? { ...i, paidBy: by } : i)),
            };
          });
        }),
    }),
    Layer.succeed(TemplateRepository, {
      add: (added) =>
        Effect.sync(() => {
          const created = { ...added, id: TemplateId.make(`template-${nextId++}`) };
          templates.push(created);
          return created;
        }),
      update: (updated) => Effect.sync(() => replace(templates, updated)),
      remove: (removed) => Effect.sync(() => removeFrom(templates, removed)),
      find: (userId, id) =>
        Effect.sync(() =>
          Option.fromNullishOr(templates.find((t) => t.userId === userId && t.id === id)),
        ),
      listFor: (userId) => Effect.sync(() => templates.filter((t) => t.userId === userId)),
      countInCategory: (categoryId) =>
        Effect.sync(() => templates.filter((t) => t.categoryId === categoryId).length),
      moveToCategory: (from, to) =>
        Effect.sync(() => {
          templates.forEach((t, index) => {
            if (t.categoryId === from) {
              templates[index] = { ...t, categoryId: to };
            }
          });
        }),
    }),
    Layer.succeed(UserDataRepository, {
      counts: (userId) =>
        Effect.sync(() => {
          return {
            accounts: countOwnedBy(accounts, userId),
            transactions: countOwnedBy(transactions, userId),
            budgets: countOwnedBy(budgets, userId),
            subscriptions: countOwnedBy(subscriptions, userId),
            salaries: countOwnedBy(salaries, userId),
            debts: countOwnedBy(debts, userId),
            templates: countOwnedBy(templates, userId),
            customCategories: countOwnedBy(
              categories.filter((c) => !c.system),
              userId,
            ),
          };
        }),
      clear: (userId) =>
        Effect.sync(() => {
          removeOwnedBy(debts, userId);
          removeOwnedBy(templates, userId);
          removeOwnedBy(transactions, userId);
          removeOwnedBy(subscriptions, userId);
          removeOwnedBy(salaries, userId);
          removeOwnedBy(budgets, userId);
          removeOwnedBy(accounts, userId);
          settings.delete(userId);
          removeOwnedBy(categories, userId);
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
        Effect.sync(() => {
          reads.exchangeRatesLatest += 1;
          return Option.fromNullishOr(
            [...exchangeRates].sort((a, b) => b.date.localeCompare(a.date))[0],
          );
        }),
      onOrBefore: (day) =>
        Effect.sync(() => {
          reads.exchangeRatesOnOrBefore += 1;
          return Option.fromNullishOr(
            exchangeRates
              .filter((r) => r.date <= day)
              .sort((a, b) => b.date.localeCompare(a.date))[0],
          );
        }),
    }),
  );

  return {
    categories,
    settings,
    budgets,
    accounts,
    exchangeRates,
    transactions,
    subscriptions,
    salaries,
    debts,
    templates,
    reads,
    resetReads,
    insertTransaction,
    layer,
  };
};
