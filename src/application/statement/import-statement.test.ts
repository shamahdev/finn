import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { systemCategoryId } from '../../domain/category/category';
import type { StatementRow } from '../../domain/statement/statement';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount, listAccounts } from '../account/manage-accounts';
import { deleteTransaction, recordTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import { importStatement, reviewStatement } from './import-statement';

const userId = UserId.make('user-1');
const expense = (name: string) => systemCategoryId(userId, 'expense', name);
const income = (name: string) => systemCategoryId(userId, 'income', name);

const rows = [
  { key: 'a', date: '2026-12-01', amount: 8_000_000, description: 'GAJI PT MAJU' },
  { key: 'b', date: '2026-12-02', amount: -54_000, description: 'KARTU DEBIT INDOMARET 0112' },
  { key: 'c', date: '2026-12-03', amount: -500_000, description: 'TRF KE 102000005678' },
  { key: 'd', date: '2026-12-04', amount: -25_000, description: 'QR 0412 MAKMUR' },
];

const openAccounts = Effect.gen(function* () {
  yield* setUpNewUser(userId);
  const bca = yield* addAccount(userId, {
    look: { preset: 'bca' },
    currency: 'IDR',
    startingBalance: 0,
  });
  const jago = yield* addAccount(userId, {
    look: { preset: 'jago' },
    currency: 'IDR',
    startingBalance: 0,
    accountNumber: '1020 0000 5678',
  });
  return { bca, jago };
});

const importAll = Effect.fn(function* (
  accountId: AccountId,
  imported: ReadonlyArray<StatementRow> = rows,
) {
  const review = yield* reviewStatement(userId, { accountId, rows: imported });
  const reviewed = new Map(review.rows.map((row) => [row.key, row]));
  return yield* importStatement(userId, {
    accountId,
    rows: imported.flatMap((row) => {
      const found = reviewed.get(row.key);
      return found && !found.recordedAs ? [{ ...row, target: found.target }] : [];
    }),
    linked: review.rows.flatMap(({ key, recordedAs }) =>
      recordedAs ? [{ key, transactionId: recordedAs }] : [],
    ),
    matchBalance: { date: '2026-12-04', balance: 10_000_000 },
  });
});

const balances = Effect.map(listAccounts(userId), (accounts) =>
  Object.fromEntries(accounts.map((a) => [a.name, a.balance])),
);

describe('importing a Statement', () => {
  it.effect('records each row once, and takes the Starting balance from the bank', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { bca, jago } = yield* openAccounts;

      const review = yield* reviewStatement(userId, { accountId: bca.id, rows });
      expect(review).toMatchObject({ isEmpty: true, balance: 0 });
      expect(review.rows.map((row) => row.target)).toEqual([
        { kind: 'category', categoryId: income('Salary') },
        { kind: 'category', categoryId: expense('Groceries') },
        { kind: 'transfer', accountId: jago.id },
        { kind: 'category', categoryId: expense('Uncategorized') },
      ]);

      expect(yield* importAll(bca.id)).toEqual({ recorded: 4 });
      expect(yield* balances).toEqual({ Cash: 0, BCA: 10_000_000, Jago: 500_000 });

      expect(yield* importAll(bca.id)).toEqual({ recorded: 0 });
      expect(repositories.transactions).toHaveLength(4);
      expect(yield* balances).toEqual({ Cash: 0, BCA: 10_000_000, Jago: 500_000 });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('finds the receiving side of a Transfer the other Account imported', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { bca, jago } = yield* openAccounts;
      yield* importAll(bca.id);
      const received = [
        { key: 'x', date: '2026-12-03', amount: 500_000, description: 'BCA · Transfer Masuk' },
      ];

      const review = yield* reviewStatement(userId, { accountId: jago.id, rows: received });
      const transfer = repositories.transactions.find((t) => t.kind === 'transfer');
      expect(review.rows).toMatchObject([{ imported: false, recordedAs: transfer?.id }]);

      expect(yield* importAll(jago.id, received)).toEqual({ recorded: 0 });
      const again = yield* reviewStatement(userId, { accountId: jago.id, rows: received });
      expect(again.rows).toMatchObject([{ imported: true, recordedAs: null }]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('matches one Transaction the User recorded by hand to one row', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { bca } = yield* openAccounts;
      const byHand = yield* recordTransaction(userId, {
        kind: 'expense',
        accountId: bca.id,
        categoryId: expense('Food & Drinks'),
        amount: 25_000,
        date: '2026-12-02',
        note: 'QR MAKMUR',
      });
      const twice = [
        { ...rows[3], key: 'd1', date: '2026-12-04' },
        { ...rows[3], key: 'd2', date: '2026-12-02' },
        { ...rows[3], key: 'd3', date: '2026-12-20' },
      ];

      const review = yield* reviewStatement(userId, { accountId: bca.id, rows: twice });

      expect(review.rows.map((row) => row.recordedAs)).toEqual([null, byHand.id, null]);
      // The same merchant keeps the Category the User gave it.
      expect(review.rows[2].target).toEqual({
        kind: 'category',
        categoryId: expense('Food & Drinks'),
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('offers a row again after its Transaction is deleted', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { bca } = yield* openAccounts;
      yield* importAll(bca.id);
      const salary = repositories.transactions.find((t) => t.kind === 'income');
      if (salary) {
        yield* deleteTransaction(userId, salary.id);
      }

      const review = yield* reviewStatement(userId, { accountId: bca.id, rows });

      expect(review.rows.map((row) => row.imported)).toEqual([false, true, true, true]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('refuses a Category of the other kind and a Transfer to the same Account', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const { bca } = yield* openAccounts;
      const base = { accountId: bca.id, linked: [], matchBalance: null };
      const wrongKind = yield* Effect.flip(
        importStatement(userId, {
          ...base,
          rows: [{ ...rows[0], target: { kind: 'category', categoryId: expense('Groceries') } }],
        }),
      );
      const sameAccount = yield* Effect.flip(
        importStatement(userId, {
          ...base,
          rows: [{ ...rows[0], target: { kind: 'transfer', accountId: bca.id } }],
        }),
      );

      expect([wrongKind.message, sameAccount.message]).toEqual([
        'Choose an income Category for "GAJI PT MAJU".',
        'Choose another Account for "GAJI PT MAJU".',
      ]);
      expect(repositories.transactions).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
