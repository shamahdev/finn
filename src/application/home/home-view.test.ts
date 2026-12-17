import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount, listAccounts } from '../account/manage-accounts';
import { addDebt, debtsView, netWorth } from '../debt/manage-debts';
import { addSalary } from '../salary/manage-salaries';
import { addSubscription, listSubscriptions } from '../subscription/manage-subscriptions';
import { periodView, recordTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import { homeView } from './home-view';

const userId = UserId.make('user-1');
const today = '2026-11-30';

describe('Home', () => {
  it.effect('shows the same figures as each detail screen', () => {
    const repositories = makeInMemoryRepositories();
    const category = (name: string) =>
      repositories.categories.find((c) => c.name === name)?.id ?? CategoryId.make('missing');
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const bca = yield* addAccount(userId, {
        look: { preset: 'bca' },
        currency: 'IDR',
        startingBalance: 5_000_000,
      });
      yield* recordTransaction(userId, {
        kind: 'expense',
        accountId: bca.id,
        categoryId: category('Food & Drinks'),
        amount: 75_000,
        date: today,
        note: '',
      });
      yield* addSubscription(
        userId,
        {
          name: 'Spotify',
          accountId: bca.id,
          categoryId: category('Entertainment'),
          currency: 'IDR',
          basePrice: 54_990,
          tax: { kind: 'fixed', amount: 0 },
          frequency: { unit: 'month', every: 1 },
          start: '2026-12-10',
          end: null,
        },
        today,
      );
      yield* addSalary(
        userId,
        {
          name: 'Payroll',
          accountId: bca.id,
          currency: 'IDR',
          amount: 9_000_000,
          frequency: { unit: 'month', every: 1 },
          start: '2026-12-25',
          end: null,
          moveWeekendToFriday: true,
        },
        today,
      );
      yield* addDebt(userId, {
        lender: { preset: 'kredivo' },
        currency: 'IDR',
        principal: 1_200_000,
        monthlyRateBasisPoints: 0,
        adminFee: { kind: 'fixed', amount: 0 },
        monthlyFee: 0,
        tenor: 3,
        dueDay: 5,
        start: today,
        installment: null,
        disbursedTo: null,
      });

      repositories.resetReads();
      const home = yield* homeView(userId, today);

      // Statement-count fence (ratstack query-design): each table is read at most once.
      expect(repositories.reads).toEqual({
        categories: 1,
        budgets: 1,
        settings: 1,
        accounts: 1,
        transactions: 1,
        totalsByAccount: 1,
        subscriptions: 1,
        salaries: 1,
        debts: 1,
        exchangeRatesLatest: 1,
        exchangeRatesOnOrBefore: 0,
      });

      expect(home.totals.map((t) => [t.name, t.total])).toEqual(
        (yield* periodView(userId, undefined, today)).totals.map((t) => [
          repositories.categories.find((c) => c.id === t.categoryId)?.name,
          t.total,
        ]),
      );
      expect(home.accounts.map((a) => a.balance)).toEqual(
        (yield* listAccounts(userId)).map((a) => a.balance),
      );
      expect(home.netWorth).toBe(yield* netWorth(userId));
      expect(home.netWorth).toBe(5_000_000 - 75_000 - 1_200_000);
      expect(home.subscriptions.map((s) => [s.name, s.nextDue, s.charge])).toEqual(
        (yield* listSubscriptions(userId)).map((s) => [s.name, s.nextDue, s.charge]),
      );
      expect(home.nextPaydays).toEqual([{ name: 'Payroll', date: '2026-12-25' }]);
      expect(home.paydayGroups).toEqual((yield* debtsView(userId, today)).groups.slice(0, 3));
      expect(home.spendingComparison).toEqual({
        current: 75_000,
        previous: 0,
        delta: 75_000,
        deltaPercent: null,
        currency: 'IDR',
      });
      expect(home.recentTransactionsByAccount[bca.id]?.map((t) => t.amount)).toEqual([75_000]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect(
    'computes spending comparison against the previous period and groups transfers per account',
    () => {
      const repositories = makeInMemoryRepositories();
      const category = (name: string) =>
        repositories.categories.find((c) => c.name === name)?.id ?? CategoryId.make('missing');
      return Effect.gen(function* () {
        yield* setUpNewUser(userId);
        const bca = yield* addAccount(userId, {
          look: { preset: 'bca' },
          currency: 'IDR',
          startingBalance: 2_000_000,
        });
        const gopay = yield* addAccount(userId, {
          look: { preset: 'gopay' },
          currency: 'IDR',
          startingBalance: 500_000,
        });
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: bca.id,
          categoryId: category('Food & Drinks'),
          amount: 200_000,
          date: '2026-10-15',
          note: 'Last period lunch',
        });
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: bca.id,
          categoryId: category('Food & Drinks'),
          amount: 150_000,
          date: '2026-11-15',
          note: 'This period lunch',
        });
        yield* recordTransaction(userId, {
          kind: 'transfer',
          accountId: bca.id,
          toAccountId: gopay.id,
          amount: 100_000,
          toAmount: 100_000,
          fee: 0,
          date: '2026-11-20',
          note: 'Top up',
        });

        repositories.resetReads();
        const home = yield* homeView(userId, today);

        expect(repositories.reads.transactions).toBe(1);
        expect(home.spendingComparison).toEqual({
          current: 150_000,
          previous: 200_000,
          delta: -50_000,
          deltaPercent: -25,
          currency: 'IDR',
        });
        expect(home.recentTransactionsByAccount[bca.id]?.map((t) => t.kind)).toEqual([
          'transfer',
          'expense',
          'expense',
        ]);
        expect(home.recentTransactionsByAccount[gopay.id]?.map((t) => t.kind)).toEqual([
          'transfer',
        ]);
      }).pipe(Effect.provide(repositories.layer));
    },
  );
});
