import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount, listAccounts, removeAccount } from '../account/manage-accounts';
import { setPeriodStartDay } from '../user-settings/manage-user-settings';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  adjustBalance,
  deleteTransaction,
  editTransaction,
  periodView,
  recentCategories,
  recordTransaction,
} from './manage-transactions';

const userId = UserId.make('user-1');

const setUp = () => {
  const repositories = makeInMemoryRepositories();
  const category = (name: string) =>
    repositories.categories.find((c) => c.name === name)?.id ?? CategoryId.make('missing');
  const balances = Effect.map(listAccounts(userId), (accounts) =>
    Object.fromEntries(accounts.map((a) => [a.name, a.balance])),
  );
  const expense = (accountId: AccountId, name: string, amount: number, date: string) =>
    recordTransaction(userId, {
      kind: 'expense',
      accountId,
      categoryId: category(name),
      amount,
      date,
      note: '',
    });
  return { repositories, category, balances, expense };
};

const openAccounts = Effect.gen(function* () {
  yield* setUpNewUser(userId);
  const cash = yield* addAccount(userId, {
    look: { preset: 'cash' },
    currency: 'IDR',
    startingBalance: 1_000_000,
  });
  const dollars = yield* addAccount(userId, {
    look: { name: 'Dollars', icon: 'wallet', color: '#2563eb' },
    currency: 'USD',
    startingBalance: 5000,
  });
  return { cash, dollars };
});

describe('Transactions', () => {
  it.effect('moves both sides of a cross-currency Transfer, and charges its fee', () => {
    const { repositories, category, balances } = setUp();
    return Effect.gen(function* () {
      const { cash, dollars } = yield* openAccounts;

      // Rp330.000 buys US$20.00, and the bank keeps a Rp6.500 fee.
      const transfer = yield* recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: dollars.id,
        amount: 330_000,
        toAmount: 2000,
        fee: 6500,
        date: '2026-11-30',
        note: 'Top up',
      });

      expect(yield* balances).toEqual({ Cash: 663_500, Dollars: 7000 });
      expect(repositories.transactions.find((t) => t.kind === 'expense')).toMatchObject({
        accountId: cash.id,
        amount: 6500,
        categoryId: category('Admin Fees'),
        transferId: transfer.id,
      });

      yield* editTransaction(userId, transfer.id, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: dollars.id,
        amount: 330_000,
        toAmount: 2000,
        fee: 0,
        date: '2026-11-30',
        note: 'Top up',
      });
      expect(yield* balances).toEqual({ Cash: 670_000, Dollars: 7000 });
      expect(repositories.transactions).toHaveLength(1);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('needs the received amount only when the currencies differ', () => {
    const { repositories, balances } = setUp();
    return Effect.gen(function* () {
      const { cash, dollars } = yield* openAccounts;
      const gopay = yield* addAccount(userId, {
        look: { preset: 'gopay' },
        currency: 'IDR',
        startingBalance: 0,
      });
      const transfer = {
        kind: 'transfer',
        amount: 50_000,
        fee: 0,
        date: '2026-11-30',
        note: '',
      } as const;

      const refused = yield* Effect.flip(
        recordTransaction(userId, {
          ...transfer,
          accountId: cash.id,
          toAccountId: dollars.id,
          toAmount: undefined,
        }),
      );
      yield* recordTransaction(userId, {
        ...transfer,
        accountId: cash.id,
        toAccountId: gopay.id,
        toAmount: 1,
      });

      expect(refused.message).toBe('Enter the amount Dollars received.');
      expect(yield* balances).toEqual({ Cash: 950_000, Dollars: 5000, GoPay: 50_000 });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('records an Adjustment that changes the Balance but not Period totals', () => {
    const { repositories, category, balances, expense } = setUp();
    return Effect.gen(function* () {
      const { cash } = yield* openAccounts;
      yield* expense(cash.id, 'Food & Drinks', 50_000, '2026-11-10');

      yield* adjustBalance(userId, {
        accountId: cash.id,
        balance: 900_000,
        date: '2026-11-12',
        note: '',
      });

      expect((yield* balances).Cash).toBe(900_000);
      expect(repositories.transactions.find((t) => t.kind === 'adjustment')?.amount).toBe(-50_000);
      const view = yield* periodView(userId, '2026-11', '2026-11-30');
      expect(view.totals).toEqual([
        { categoryId: category('Food & Drinks'), kind: 'expense', currency: 'IDR', total: 50_000 },
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('groups Transactions by Period and regroups them when the start day changes', () => {
    const { repositories, expense } = setUp();
    return Effect.gen(function* () {
      const { cash } = yield* openAccounts;
      yield* expense(cash.id, 'Bills & Utilities', 100_000, '2026-01-25');
      yield* expense(cash.id, 'Bills & Utilities', 20_000, '2026-02-24');
      yield* expense(cash.id, 'Bills & Utilities', 3000, '2026-02-25');

      const totalOf = (key: string) =>
        Effect.map(periodView(userId, key, '2026-02-01'), (view) => ({
          start: view.period.start,
          end: view.period.end,
          total: view.totals.reduce((sum, t) => sum + t.total, 0),
        }));

      expect(yield* totalOf('2026-02')).toEqual({
        start: '2026-02-01',
        end: '2026-02-28',
        total: 23_000,
      });

      yield* setPeriodStartDay(userId, 25);
      expect(yield* totalOf('2026-02')).toEqual({
        start: '2026-01-25',
        end: '2026-02-24',
        total: 120_000,
      });
      expect((yield* totalOf('2026-03')).total).toBe(3000);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('edits and deletes a Transaction, and keeps a fee tied to its Transfer', () => {
    const { repositories, category, balances, expense } = setUp();
    return Effect.gen(function* () {
      const { cash, dollars } = yield* openAccounts;
      const lunch = yield* expense(cash.id, 'Food & Drinks', 45_000, '2026-11-30');

      yield* editTransaction(userId, lunch.id, {
        kind: 'expense',
        accountId: cash.id,
        categoryId: category('Shopping'),
        amount: 60_000,
        date: '2026-11-29',
        note: 'Shoes',
      });
      expect(repositories.transactions[0]).toMatchObject({
        amount: 60_000,
        categoryId: category('Shopping'),
        date: '2026-11-29',
        note: 'Shoes',
      });

      yield* deleteTransaction(userId, lunch.id);
      expect(yield* balances).toEqual({ Cash: 1_000_000, Dollars: 5000 });

      const transfer = yield* recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: dollars.id,
        amount: 165_000,
        toAmount: 1000,
        fee: 2500,
        date: '2026-11-30',
        note: '',
      });
      const fee = repositories.transactions.find((t) => t.kind === 'expense');
      const refused = yield* Effect.flip(deleteTransaction(userId, fee?.id ?? transfer.id));
      expect(refused.message).toBe('Edit the Transfer to remove its fee.');

      yield* deleteTransaction(userId, transfer.id);
      expect(repositories.transactions).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect(
    'refuses an archived Account, a Category of the other kind, and one Account twice',
    () => {
      const { repositories, category, expense } = setUp();
      return Effect.gen(function* () {
        const { cash, dollars } = yield* openAccounts;
        const wrongKind = yield* Effect.flip(
          recordTransaction(userId, {
            kind: 'income',
            accountId: cash.id,
            categoryId: category('Transport'),
            amount: 1000,
            date: '2026-11-30',
            note: '',
          }),
        );
        const sameAccount = yield* Effect.flip(
          recordTransaction(userId, {
            kind: 'transfer',
            accountId: cash.id,
            toAccountId: cash.id,
            amount: 1000,
            toAmount: undefined,
            fee: 0,
            date: '2026-11-30',
            note: '',
          }),
        );
        yield* removeAccount(userId, dollars.id, false);
        const archived = yield* Effect.flip(
          expense(dollars.id, 'Bills & Utilities', 100, '2026-11-30'),
        );

        expect([wrongKind.message, sameAccount.message, archived.message]).toEqual([
          'Choose an income Category.',
          'Choose two different Accounts.',
          'Dollars is archived. Restore it to record Transactions.',
        ]);
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect('lists recent Categories by use, without fees and old Transactions', () => {
    const { repositories, category, expense } = setUp();
    return Effect.gen(function* () {
      const { cash, dollars } = yield* openAccounts;
      yield* expense(cash.id, 'Shopping', 1000, '2026-08-01');
      yield* expense(cash.id, 'Transport', 1000, '2026-11-01');
      yield* expense(cash.id, 'Food & Drinks', 1000, '2026-11-02');
      yield* expense(cash.id, 'Food & Drinks', 1000, '2026-11-03');
      yield* recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: dollars.id,
        amount: 330_000,
        toAmount: 2000,
        fee: 6500,
        date: '2026-11-30',
        note: '',
      });

      expect(yield* recentCategories(userId, '2026-11-30')).toEqual([
        category('Food & Drinks'),
        category('Transport'),
      ]);
      expect(yield* recentCategories(UserId.make('user-2'), '2026-11-30')).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
