import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { addAccount, listAccounts } from '../../application/account/manage-accounts';
import {
  adjustBalance,
  recordTransaction,
} from '../../application/transaction/manage-transactions';
import { setUpNewUser } from '../../application/user/set-up-new-user';
import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../repositories/in-memory';
import { deleteMcpTransaction, editMcpTransaction } from './transaction-tools';

const userId = UserId.make('user-1');

const setUp = () => {
  const repositories = makeInMemoryRepositories();
  const category = (name: string) =>
    repositories.categories.find((c) => c.name === name)?.id ?? CategoryId.make('missing');
  const balances = Effect.map(listAccounts(userId), (accounts) =>
    Object.fromEntries(accounts.map((a) => [a.name, a.balance])),
  );
  const openAccounts = Effect.gen(function* () {
    yield* setUpNewUser(userId);
    const cash = yield* addAccount(userId, {
      look: { preset: 'cash' },
      currency: 'IDR',
      startingBalance: 1_000_000,
    });
    const gopay = yield* addAccount(userId, {
      look: { preset: 'gopay' },
      currency: 'IDR',
      startingBalance: 500_000,
    });
    const dollars = yield* addAccount(userId, {
      look: { name: 'Dollars', icon: 'wallet', color: '#2563eb' },
      currency: 'USD',
      startingBalance: 5000,
    });
    return { cash, gopay, dollars };
  });
  return { repositories, category, balances, openAccounts };
};

describe('MCP transaction tools', () => {
  it.effect(
    'partially edits an Expense without clobbering omitted fields and converts units',
    () => {
      const { repositories, category, balances, openAccounts } = setUp();
      return Effect.gen(function* () {
        const { cash, dollars } = yield* openAccounts;
        const lunch = yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: category('Food & Drinks'),
          amount: 45_000,
          date: '2026-12-10',
          note: 'Nasi padang',
        });

        const updatedNote = yield* editMcpTransaction(userId, {
          id: lunch.id,
          note: 'Nasi padang + teh',
        });
        expect(updatedNote).toMatchObject({
          id: lunch.id,
          amount: 45_000,
          date: '2026-12-10',
          note: 'Nasi padang + teh',
          categoryId: category('Food & Drinks'),
        });

        const updatedUsd = yield* editMcpTransaction(userId, {
          id: lunch.id,
          accountId: dollars.id,
          amount: 12.5,
        });
        expect(updatedUsd).toMatchObject({
          id: lunch.id,
          accountId: dollars.id,
          amount: 1250,
          note: 'Nasi padang + teh',
        });
        expect(yield* balances).toEqual({ Cash: 1_000_000, GoPay: 500_000, Dollars: 3750 });
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect(
    'requires amount when moving an Expense to an Account with a different currency',
    () => {
      const { repositories, category, openAccounts } = setUp();
      return Effect.gen(function* () {
        const { cash, dollars } = yield* openAccounts;
        const lunch = yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: category('Food & Drinks'),
          amount: 45_000,
          date: '2026-12-10',
          note: '',
        });

        const err = yield* Effect.flip(
          editMcpTransaction(userId, {
            id: lunch.id,
            accountId: dollars.id,
          }),
        );
        expect(err.message).toBe(
          'Specify amount when moving a Transaction to an Account with a different currency.',
        );
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect(
    'preserves Transfer fee on partial edit and allows updating or clearing the fee',
    () => {
      const { repositories, balances, openAccounts } = setUp();
      return Effect.gen(function* () {
        const { cash, dollars } = yield* openAccounts;
        const transfer = yield* recordTransaction(userId, {
          kind: 'transfer',
          accountId: cash.id,
          toAccountId: dollars.id,
          amount: 330_000,
          toAmount: 2000,
          fee: 6500,
          date: '2026-12-10',
          note: 'Top up',
        });

        // Partial edit of note preserves amount, toAmount, and fee.
        const renamed = yield* editMcpTransaction(userId, {
          id: transfer.id,
          note: 'USD top up',
        });
        expect(renamed).toMatchObject({
          id: transfer.id,
          amount: 330_000,
          toAmount: 2000,
          note: 'USD top up',
        });
        expect(yield* balances).toEqual({ Cash: 663_500, GoPay: 500_000, Dollars: 7000 });

        // Update toAmount in major USD units and clear fee.
        const adjusted = yield* editMcpTransaction(userId, {
          id: transfer.id,
          toAmount: 21.25,
          fee: 0,
        });
        expect(adjusted).toMatchObject({
          id: transfer.id,
          amount: 330_000,
          toAmount: 2125,
        });
        expect(yield* balances).toEqual({ Cash: 670_000, GoPay: 500_000, Dollars: 7125 });
        expect(repositories.transactions).toHaveLength(1);
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect('updates both sides of a same-currency Transfer when only amount changes', () => {
    const { repositories, balances, openAccounts } = setUp();
    return Effect.gen(function* () {
      const { cash, gopay } = yield* openAccounts;
      const transfer = yield* recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: gopay.id,
        amount: 100_000,
        fee: 0,
        date: '2026-12-10',
        note: '',
      });

      const updated = yield* editMcpTransaction(userId, {
        id: transfer.id,
        amount: 150_000,
      });
      expect(updated).toMatchObject({ amount: 150_000, toAmount: 150_000 });
      expect(yield* balances).toEqual({ Cash: 850_000, GoPay: 650_000, Dollars: 5000 });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('supports partial edits on Adjustments and rejects unsupported fields', () => {
    const { repositories, balances, openAccounts } = setUp();
    return Effect.gen(function* () {
      const { dollars } = yield* openAccounts;
      const adjustment = yield* adjustBalance(userId, {
        accountId: dollars.id,
        balance: 4000,
        date: '2026-12-10',
        note: 'Count',
      });

      const updated = yield* editMcpTransaction(userId, {
        id: adjustment.id,
        amount: -5.5,
      });
      expect(updated).toMatchObject({
        id: adjustment.id,
        kind: 'adjustment',
        amount: -550,
        note: 'Count',
      });
      expect(yield* balances).toEqual({ Cash: 1_000_000, GoPay: 500_000, Dollars: 4450 });

      const badField = yield* Effect.flip(
        editMcpTransaction(userId, {
          id: adjustment.id,
          fee: 1,
        }),
      );
      expect(badField.message).toBe('An Adjustment only supports amount, date, and note.');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('deletes a Transaction and refuses direct deletion of a Transfer fee Expense', () => {
    const { repositories, balances, openAccounts } = setUp();
    return Effect.gen(function* () {
      const { cash, dollars } = yield* openAccounts;
      const transfer = yield* recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: dollars.id,
        amount: 165_000,
        toAmount: 1000,
        fee: 2500,
        date: '2026-12-10',
        note: '',
      });
      const fee = repositories.transactions.find((t) => t.kind === 'expense');

      const refused = yield* Effect.flip(deleteMcpTransaction(userId, fee?.id ?? transfer.id));
      expect(refused.message).toBe('Edit the Transfer to remove its fee.');

      const result = yield* deleteMcpTransaction(userId, transfer.id);
      expect(result).toEqual({ deleted: true, id: transfer.id });
      expect(repositories.transactions).toEqual([]);
      expect(yield* balances).toEqual({ Cash: 1_000_000, GoPay: 500_000, Dollars: 5000 });
    }).pipe(Effect.provide(repositories.layer));
  });
});
