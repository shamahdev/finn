import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { defaultAccountForKind } from '../../domain/account/account';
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
  reorderAccounts,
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

  it.effect('adds and edits a custom Account while keeping Cash available', () => {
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
        {
          name: 'Cash',
          preset: 'cash',
          icon: 'cash',
          currency: 'IDR',
          startingBalance: 0,
          balance: 0,
          archived: false,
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
          repositories.categories.find((c) => c.name === 'Bills & Utilities')?.id ??
          CategoryId.make(''),
        amount: 10_000,
        date: '2026-11-30',
        note: '',
      });

      yield* removeAccount(userId, gopay.id, false);
      expect((yield* listAccounts(userId)).find((a) => a.id === gopay.id)).toMatchObject({
        archived: true,
        balance: 40_000,
      });
      expect(repositories.transactions).toHaveLength(1);

      yield* restoreAccount(userId, gopay.id);
      expect((yield* listAccounts(userId)).find((a) => a.id === gopay.id)).toMatchObject({
        archived: false,
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('deletes an Account with its Transactions and keeps other Balances', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const category = (name: string) => categoryIdIn(repositories.categories, name);
      const open = (preset: 'ovo' | 'bca', startingBalance: number) =>
        addAccount(userId, { look: { preset }, currency: 'IDR', startingBalance });
      const cash = (yield* listAccounts(userId))[0];
      yield* editAccount(userId, cash.id, {
        look: { preset: 'cash' },
        startingBalance: 50_000,
      });
      const ovo = yield* open('ovo', 100_000);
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

  it.effect('protects the last active Cash Account from removal or renaming', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const cash = (yield* listAccounts(userId))[0];

      const archived = yield* Effect.flip(removeAccount(userId, cash.id, false));
      expect(archived._tag).toBe('DefaultCashAccountProtected');

      const deleted = yield* Effect.flip(removeAccount(userId, cash.id, true));
      expect(deleted._tag).toBe('DefaultCashAccountProtected');

      const changed = yield* Effect.flip(
        editAccount(userId, cash.id, { look: { preset: 'bca' }, startingBalance: 0 }),
      );
      expect(changed._tag).toBe('DefaultCashAccountProtected');

      // Updating the starting balance of Cash is still allowed.
      yield* editAccount(userId, cash.id, { look: { preset: 'cash' }, startingBalance: 250_000 });
      expect((yield* listAccounts(userId))[0]?.balance).toBe(250_000);

      // Adding a second Cash Account allows removing the extra one.
      const usdCash = yield* addAccount(userId, {
        look: { preset: 'cash' },
        currency: 'USD',
        startingBalance: 5000,
      });
      yield* removeAccount(userId, usdCash.id, true);
      expect((yield* listAccounts(userId)).map((a) => a.id)).toEqual([cash.id]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('creates only one Cash Account under concurrent listAccounts calls', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const [first, second, third] = yield* Effect.all(
        [listAccounts(userId), listAccounts(userId), listAccounts(userId)],
        { concurrency: 'unbounded' },
      );
      expect(first).toHaveLength(1);
      expect(second).toHaveLength(1);
      expect(third).toHaveLength(1);
      expect(first[0]?.preset).toBe('cash');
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
      expect((yield* listAccounts(userId)).map((a) => a.preset)).toEqual(['cash']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('keeps at most one default expense and one default income Account per User', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const bca = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'IDR',
        startingBalance: 0,
        isDefaultExpense: true,
        isDefaultIncome: true,
      });
      const gopay = yield* addAccount(userId, {
        look: { preset: 'gopay' },
        currency: 'IDR',
        startingBalance: 0,
        isDefaultExpense: true,
      });

      const afterAdd = yield* listAccounts(userId);
      expect(afterAdd.find((a) => a.id === bca.id)).toMatchObject({
        isDefaultExpense: false,
        isDefaultIncome: true,
      });
      expect(afterAdd.find((a) => a.id === gopay.id)).toMatchObject({
        isDefaultExpense: true,
        isDefaultIncome: false,
      });
      expect(defaultAccountForKind(afterAdd, 'expense')).toBe(gopay.id);
      expect(defaultAccountForKind(afterAdd, 'income')).toBe(bca.id);

      // Reassigning default income to GoPay clears BCA's default income tag.
      yield* editAccount(userId, gopay.id, {
        look: { preset: 'gopay' },
        startingBalance: 0,
        isDefaultIncome: true,
      });
      const afterEdit = yield* listAccounts(userId);
      expect(afterEdit.find((a) => a.id === bca.id)?.isDefaultIncome).toBe(false);
      expect(afterEdit.find((a) => a.id === gopay.id)).toMatchObject({
        isDefaultExpense: true,
        isDefaultIncome: true,
      });

      // Archiving clears default tags so archived accounts are never selected.
      yield* removeAccount(userId, gopay.id, false);
      const afterArchive = yield* listAccounts(userId);
      expect(afterArchive.find((a) => a.id === gopay.id)).toMatchObject({
        archived: true,
        isDefaultExpense: false,
        isDefaultIncome: false,
      });
      expect(defaultAccountForKind(afterArchive, 'expense')).toBe(bca.id);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('saves, preserves, updates, and clears optional accountNumber and label', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const bca = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'IDR',
        startingBalance: 0,
        accountNumber: '  1234 5678 9012  ',
        label: '  Payroll  ',
      });
      const blank = yield* addAccount(userId, {
        look: { preset: 'gopay' },
        currency: 'IDR',
        startingBalance: 0,
        accountNumber: '   ',
        label: '',
      });

      expect(bca).toMatchObject({
        accountNumber: '1234 5678 9012',
        label: 'Payroll',
      });
      expect(blank).toMatchObject({
        accountNumber: null,
        label: null,
      });

      // Omitting accountNumber and label preserves the existing values.
      yield* editAccount(userId, bca.id, {
        look: { preset: 'bca' },
        startingBalance: 100_000,
      });
      expect((yield* listAccounts(userId)).find((a) => a.id === bca.id)).toMatchObject({
        accountNumber: '1234 5678 9012',
        label: 'Payroll',
      });

      // Passing new values updates and trims them.
      yield* editAccount(userId, bca.id, {
        look: { preset: 'bca' },
        startingBalance: 100_000,
        accountNumber: ' 8800 4321 ',
        label: ' Primary ',
      });
      expect((yield* listAccounts(userId)).find((a) => a.id === bca.id)).toMatchObject({
        accountNumber: '8800 4321',
        label: 'Primary',
      });

      // Passing null or empty string clears them.
      yield* editAccount(userId, bca.id, {
        look: { preset: 'bca' },
        startingBalance: 100_000,
        accountNumber: null,
        label: '',
      });
      expect((yield* listAccounts(userId)).find((a) => a.id === bca.id)).toMatchObject({
        accountNumber: null,
        label: null,
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('appends new Accounts at the end and reorders only owned Accounts', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const cash = (yield* listAccounts(userId))[0];
      const bca = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'IDR',
        startingBalance: 0,
      });
      const gopay = yield* addAccount(userId, {
        look: { preset: 'gopay' },
        currency: 'IDR',
        startingBalance: 0,
      });
      const other = yield* addAccount(otherUserId, {
        look: { preset: 'dana' },
        currency: 'IDR',
        startingBalance: 0,
      });

      expect((yield* listAccounts(userId)).map((a) => a.id)).toEqual([cash.id, bca.id, gopay.id]);

      // Unknown or foreign IDs and duplicates are ignored; omitted owned IDs keep their relative order at the end.
      yield* reorderAccounts(userId, [gopay.id, other.id, gopay.id]);

      expect((yield* listAccounts(userId)).map((a) => [a.id, a.sortOrder])).toEqual([
        [gopay.id, 0],
        [cash.id, 1],
        [bca.id, 2],
      ]);
      expect((yield* listAccounts(otherUserId)).find((a) => a.id === other.id)?.sortOrder).toBe(0);
    }).pipe(Effect.provide(repositories.layer));
  });
});
