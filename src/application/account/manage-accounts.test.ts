import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { recordTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  addAccount,
  editAccount,
  listAccounts,
  removeAccount,
  restoreAccount,
} from './manage-accounts';

const userId = UserId.make('user-1');
const otherUserId = UserId.make('user-2');

const categoryIdIn = (categories: ReadonlyArray<{ id: CategoryId; name: string }>, name: string) =>
  categories.find((c) => c.name === name)?.id ?? CategoryId.make('missing');

describe('Accounts', () => {
  it.effect('adds a preset Account with the preset name, icon and colour', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const bca = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'IDR',
        startingBalance: 2_500_000,
      });

      expect(bca).toMatchObject({
        name: 'BCA',
        preset: 'bca',
        icon: 'bank',
        currency: 'IDR',
        startingBalance: 2_500_000,
        archived: false,
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('adds and edits a custom Account', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const savings = yield* addAccount(userId, {
        look: { name: 'Savings jar', icon: 'piggy-bank', color: '#d97706' },
        currency: 'USD',
        startingBalance: 1250,
      });

      yield* editAccount(userId, savings.id, {
        look: { name: 'Travel fund', icon: 'briefcase', color: '#2563eb' },
        startingBalance: 4000,
      });

      expect(yield* listAccounts(userId)).toMatchObject([
        {
          name: 'Travel fund',
          preset: null,
          icon: 'briefcase',
          color: '#2563eb',
          currency: 'USD',
          startingBalance: 4000,
          balance: 4000,
        },
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('derives each Balance from the Starting balance and Transactions', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const cash = yield* addAccount(userId, {
        look: { preset: 'cash' },
        currency: 'IDR',
        startingBalance: 100_000,
      });
      const savings = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'USD',
        startingBalance: 10_000,
      });
      yield* setUpNewUser(userId);
      const on = { date: '2026-11-30', note: '' };
      yield* recordTransaction(userId, {
        ...on,
        kind: 'expense',
        accountId: cash.id,
        categoryId: categoryIdIn(repositories.categories, 'Food & Drinks'),
        amount: 25_000,
      });
      yield* recordTransaction(userId, {
        ...on,
        kind: 'income',
        accountId: cash.id,
        categoryId: categoryIdIn(repositories.categories, 'Gift'),
        amount: 40_000,
      });
      // Rp32.000 out of cash and US$2.00 into savings, plus a Rp1.000 fee.
      yield* recordTransaction(userId, {
        ...on,
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: savings.id,
        amount: 32_000,
        toAmount: 200,
        fee: 1000,
      });

      expect((yield* listAccounts(userId)).map((a) => a.balance)).toEqual([82_000, 10_200]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('archives an Account removed without its Transactions, and restores it', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const gopay = yield* addAccount(userId, {
        look: { preset: 'gopay' },
        currency: 'IDR',
        startingBalance: 50_000,
      });
      yield* setUpNewUser(userId);
      yield* recordTransaction(userId, {
        kind: 'expense',
        accountId: gopay.id,
        categoryId:
          repositories.categories.find((c) => c.name === 'Bills')?.id ?? CategoryId.make(''),
        amount: 10_000,
        date: '2026-11-30',
        note: '',
      });

      yield* removeAccount(userId, gopay.id, false);
      expect(yield* listAccounts(userId)).toMatchObject([{ archived: true, balance: 40_000 }]);
      expect(repositories.transactions).toHaveLength(1);

      yield* restoreAccount(userId, gopay.id);
      expect(yield* listAccounts(userId)).toMatchObject([{ archived: false }]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('deletes an Account with its Transactions and keeps other Balances', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const category = (name: string) => categoryIdIn(repositories.categories, name);
      const open = (preset: 'ovo' | 'cash' | 'bca', startingBalance: number) =>
        addAccount(userId, { look: { preset }, currency: 'IDR', startingBalance });
      const ovo = yield* open('ovo', 100_000);
      const cash = yield* open('cash', 50_000);
      const bca = yield* open('bca', 500_000);
      const on = { date: '2026-11-30', note: '' };
      yield* recordTransaction(userId, {
        ...on,
        kind: 'expense',
        accountId: ovo.id,
        categoryId: category('Transport'),
        amount: 10_000,
      });
      // OVO sends Rp20.000 to cash; BCA sends Rp30.000 to OVO with a Rp2.500 fee.
      yield* recordTransaction(userId, {
        ...on,
        kind: 'transfer',
        accountId: ovo.id,
        toAccountId: cash.id,
        amount: 20_000,
        toAmount: undefined,
        fee: 0,
      });
      yield* recordTransaction(userId, {
        ...on,
        kind: 'transfer',
        accountId: bca.id,
        toAccountId: ovo.id,
        amount: 30_000,
        toAmount: undefined,
        fee: 2500,
      });
      const balancesWithoutOvo = (yield* listAccounts(userId))
        .filter((a) => a.id !== ovo.id)
        .map((a) => a.balance);

      yield* removeAccount(userId, ovo.id, true);

      const after = yield* listAccounts(userId);
      expect(after.map((a) => a.name)).toEqual(['Cash', 'BCA']);
      expect(after.map((a) => a.balance)).toEqual(balancesWithoutOvo);
      expect(balancesWithoutOvo).toEqual([70_000, 467_500]);
      expect(
        repositories.transactions.map((t) => [
          t.kind,
          t.accountId,
          t.amount,
          'categoryId' in t ? t.categoryId : null,
          'transferId' in t ? t.transferId : null,
        ]),
      ).toEqual([
        ['income', cash.id, 20_000, category('Other'), null],
        ['expense', bca.id, 30_000, category('Uncategorized'), null],
        ['expense', bca.id, 2500, category('Admin Fees'), null],
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect("cannot change or see another User's Account", () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const theirs = yield* addAccount(otherUserId, {
        look: { preset: 'dana' },
        currency: 'IDR',
        startingBalance: 0,
      });

      const refused = yield* Effect.flip(removeAccount(userId, theirs.id, true));

      expect(refused._tag).toBe('AccountNotFound');
      expect(yield* listAccounts(userId)).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
