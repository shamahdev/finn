import { Effect } from 'effect';

import type { Account, AccountId } from '../../domain/account/account';
import type { CategoryId } from '../../domain/category/category';
import { categoryMap, isEffectivelyHidden } from '../../domain/category/category-tree';
import type { StatementRow } from '../../domain/statement/statement';
import { merchantKey, suggestCategoryName } from '../../domain/statement/suggest-category';
import { InvalidTransaction, totalsByAccount } from '../../domain/transaction/transaction';
import type {
  NewTransaction,
  Transaction,
  TransactionId,
} from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';
import { findOwnedAccount } from '../account/manage-accounts';
import { AccountRepository } from '../account/account-repository';
import { listCategories } from '../category/manage-categories';
import { TransactionRepository } from '../transaction/transaction-repository';
import { StatementRepository } from './statement-repository';

// What a Statement row becomes: an Expense or Income in a Category, or a
// Transfer with another Account.
export type RowTarget =
  | { readonly kind: 'category'; readonly categoryId: CategoryId }
  | { readonly kind: 'transfer'; readonly accountId: AccountId };

export type ReviewedRow = {
  readonly key: string;
  readonly target: RowTarget;
  // Whether an earlier import recorded the row.
  readonly imported: boolean;
  // A Transaction recorded another way that looks like this row.
  readonly recordedAs: TransactionId | null;
};

const invalid = (reason: string) => Effect.fail(new InvalidTransaction({ reason }));

// A bank can book a payment days after the User recorded it.
const MATCH_DAYS = 3;

const daysBetween = (a: string, b: string) =>
  Math.abs(Date.parse(a) - Date.parse(b)) / (24 * 60 * 60 * 1000);

const effectOn = (accountId: AccountId, transactions: ReadonlyArray<NewTransaction>) =>
  totalsByAccount(transactions).get(accountId) ?? 0;

// Pairs rows with Transactions of the same amount, the closest dates first.
// Each Transaction matches at most one row.
const matchRecorded = (
  accountId: AccountId,
  rows: ReadonlyArray<StatementRow>,
  transactions: ReadonlyArray<Transaction>,
) => {
  const matches = new Map<string, TransactionId>();
  const byAmount = new Map<number, Array<Transaction>>();
  for (const t of transactions) {
    if (t.kind !== 'adjustment') {
      const amount = effectOn(accountId, [t]);
      byAmount.set(amount, [...(byAmount.get(amount) ?? []), t]);
    }
  }
  const taken = new Set<TransactionId>();
  for (let days = 0; days <= MATCH_DAYS; days++) {
    for (const row of rows) {
      if (matches.has(row.key)) {
        continue;
      }
      const match = byAmount
        .get(row.amount)
        ?.find((t) => !taken.has(t.id) && daysBetween(t.date, row.date) === days);
      if (match) {
        taken.add(match.id);
        matches.set(row.key, match.id);
      }
    }
  }
  return matches;
};

const digitsOf = (text: string) => text.replaceAll(/\D/g, '');

const mentions = (row: StatementRow, account: Account) => {
  const number = digitsOf(account.accountNumber ?? '');
  return number.length >= 6 && row.description.split(/\s+/).some((word) => word === number);
};

// Compares a Statement with what Finn has, and suggests what each row is. It
// changes nothing.
export const reviewStatement = Effect.fn('reviewStatement')(function* (
  userId: UserId,
  input: { readonly accountId: AccountId; readonly rows: ReadonlyArray<StatementRow> },
) {
  const accounts = yield* AccountRepository;
  const transactions = yield* TransactionRepository;
  const statements = yield* StatementRepository;
  const account = yield* findOwnedAccount(userId, input.accountId);
  const [allAccounts, categories, recorded, imported] = yield* Effect.all(
    [
      accounts.listFor(userId),
      listCategories(userId),
      transactions.listForAccount(account.id),
      statements.importedRows(account.id),
    ],
    { concurrency: 'unbounded' },
  );

  const byId = categoryMap(categories);
  const systemCategory = (name: string, kind: 'expense' | 'income') => {
    const found = categories.find((c) => c.system && c.kind === kind && c.name === name);
    return found && !isEffectivelyHidden(found, byId) ? found : undefined;
  };
  // What the User chose for the same merchant last time beats the word rules.
  const chosenBefore = new Map<string, CategoryId>();
  for (const t of [...recorded].sort((a, b) => a.date.localeCompare(b.date))) {
    if ((t.kind === 'expense' || t.kind === 'income') && merchantKey(t.note) !== '') {
      chosenBefore.set(`${t.kind}:${merchantKey(t.note)}`, t.categoryId);
    }
  }
  const others = allAccounts.filter(
    (a) => a.id !== account.id && !a.archived && a.currency === account.currency,
  );

  const importedIds = new Set(imported.values());
  const matches = matchRecorded(
    account.id,
    input.rows.filter((row) => !imported.has(row.key)),
    recorded.filter((t) => !importedIds.has(t.id)),
  );

  const rows: Array<ReviewedRow> = [];
  for (const row of input.rows) {
    const kind = row.amount < 0 ? 'expense' : 'income';
    const other = others.find((a) => mentions(row, a));
    const categoryId =
      chosenBefore.get(`${kind}:${merchantKey(row.description)}`) ??
      systemCategory(suggestCategoryName(row.description, kind), kind)?.id ??
      categories.find(
        (c) =>
          c.system &&
          c.kind === kind &&
          c.name === (kind === 'expense' ? 'Uncategorized' : 'Other'),
      )?.id;
    if (categoryId === undefined) {
      return yield* invalid(`Add an ${kind} Category first.`);
    }
    rows.push({
      key: row.key,
      target: other ? { kind: 'transfer', accountId: other.id } : { kind: 'category', categoryId },
      imported: imported.has(row.key),
      recordedAs: matches.get(row.key) ?? null,
    });
  }

  const lastDate = input.rows.reduce((last, row) => (row.date > last ? row.date : last), '');
  return {
    rows,
    // The Balance in Finn at the end of the Statement, before importing it.
    balance:
      account.startingBalance +
      effectOn(
        account.id,
        recorded.filter((t) => t.date <= lastDate),
      ),
    // An Account with no history yet can take its Starting balance from the bank.
    isEmpty: recorded.length === 0,
  };
});

export type StatementImport = {
  readonly accountId: AccountId;
  readonly rows: ReadonlyArray<StatementRow & { readonly target: RowTarget }>;
  readonly linked: ReadonlyArray<{ readonly key: string; readonly transactionId: TransactionId }>;
  // Moves the Starting balance so that the Balance on `date` is `balance`.
  readonly matchBalance: { readonly date: string; readonly balance: number } | null;
};

// Records the chosen rows of a Statement. Rows from an earlier import are
// left out, so a repeated call records nothing twice.
export const importStatement = Effect.fn('importStatement')(function* (
  userId: UserId,
  input: StatementImport,
) {
  const accounts = yield* AccountRepository;
  const transactions = yield* TransactionRepository;
  const statements = yield* StatementRepository;
  const account = yield* findOwnedAccount(userId, input.accountId);
  if (account.archived) {
    return yield* invalid(`${account.name} is archived. Restore it to record Transactions.`);
  }
  const [allAccounts, categories, recorded, imported] = yield* Effect.all(
    [
      accounts.listFor(userId),
      listCategories(userId),
      transactions.listForAccount(account.id),
      statements.importedRows(account.id),
    ],
    { concurrency: 'unbounded' },
  );
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const accountsById = new Map(allAccounts.map((a) => [a.id, a]));
  const recordedIds = new Set(recorded.map((t) => t.id));
  const seen = new Set(imported.keys());
  const isNew = ({ key }: { readonly key: string }) => {
    const unseen = !seen.has(key);
    seen.add(key);
    return unseen;
  };

  const added: Array<{ key: string; transaction: NewTransaction }> = [];
  for (const row of input.rows.filter(isNew)) {
    const { key, target } = row;
    const common = { userId, date: row.date, note: row.description, amount: Math.abs(row.amount) };
    if (row.amount === 0) {
      return yield* invalid('A Statement row needs an amount.');
    }
    const kind = row.amount < 0 ? 'expense' : 'income';
    if (target.kind === 'category') {
      if (categoriesById.get(target.categoryId)?.kind !== kind) {
        return yield* invalid(`Choose an ${kind} Category for "${row.description}".`);
      }
      added.push({
        key,
        transaction: {
          ...common,
          kind,
          accountId: account.id,
          categoryId: target.categoryId,
          transferId: null,
          generated: false,
        },
      });
      continue;
    }
    const other = accountsById.get(target.accountId);
    if (!other || other.archived || other.id === account.id) {
      return yield* invalid(`Choose another Account for "${row.description}".`);
    }
    if (other.currency !== account.currency) {
      return yield* invalid(`${other.name} is not in ${account.currency}.`);
    }
    const [from, to] = kind === 'expense' ? [account, other] : [other, account];
    added.push({
      key,
      transaction: {
        ...common,
        kind: 'transfer',
        accountId: from.id,
        toAccountId: to.id,
        toAmount: common.amount,
      },
    });
  }
  const linked = input.linked.filter((row) => recordedIds.has(row.transactionId)).filter(isNew);

  let startingBalance = account.startingBalance;
  if (input.matchBalance) {
    const { date, balance } = input.matchBalance;
    const through = [...recorded, ...added.map((row) => row.transaction)].filter(
      (t) => t.date <= date,
    );
    startingBalance = balance - effectOn(account.id, through);
  }
  yield* statements.save({ accountId: account.id, added, linked, startingBalance });
  return { recorded: added.length };
});
