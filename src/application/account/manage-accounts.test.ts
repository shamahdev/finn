import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import {
  addAccount,
  editAccount,
  listAccounts,
  removeAccount,
  restoreAccount,
} from './manage-accounts';

const userId = UserId.make('user-1');
const otherUserId = UserId.make('user-2');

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
      repositories.accountTransactions.push(
        { accountId: cash.id, amount: -25_000 },
        { accountId: cash.id, amount: 40_000 },
      );

      const [listed] = yield* listAccounts(userId);

      expect(listed?.balance).toBe(115_000);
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
      repositories.accountTransactions.push({ accountId: gopay.id, amount: -10_000 });

      yield* removeAccount(userId, gopay.id, false);
      expect(yield* listAccounts(userId)).toMatchObject([{ archived: true, balance: 40_000 }]);
      expect(repositories.accountTransactions).toHaveLength(1);

      yield* restoreAccount(userId, gopay.id);
      expect(yield* listAccounts(userId)).toMatchObject([{ archived: false }]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('deletes an Account together with its Transactions', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const ovo = yield* addAccount(userId, {
        look: { preset: 'ovo' },
        currency: 'IDR',
        startingBalance: 0,
      });
      const cash = yield* addAccount(userId, {
        look: { preset: 'cash' },
        currency: 'IDR',
        startingBalance: 0,
      });
      repositories.accountTransactions.push(
        { accountId: ovo.id, amount: -10_000 },
        { accountId: cash.id, amount: -5000 },
      );

      yield* removeAccount(userId, ovo.id, true);

      expect((yield* listAccounts(userId)).map((a) => a.name)).toEqual(['Cash']);
      expect(repositories.accountTransactions).toEqual([{ accountId: cash.id, amount: -5000 }]);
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
