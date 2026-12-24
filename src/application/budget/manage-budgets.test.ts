import { describe, expect, it } from '@effect/vitest';
import { Effect, Option } from 'effect';

import type { Category } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount } from '../account/manage-accounts';
import { addCategory, deleteCategory } from '../category/manage-categories';
import { recordTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import { setBudgetWarningThreshold } from '../user-settings/manage-user-settings';
import { budgetPeriodView, removeBudget, setBudget } from './manage-budgets';

const userId = UserId.make('user-1');

const named = (categories: ReadonlyArray<Category>, name: string) => {
  const found = categories.find((c) => c.name === name);
  if (!found) {
    throw new Error(`No Category named ${name}`);
  }
  return found;
};

describe('Budgets', () => {
  it.effect(
    'carries forward from effectiveFrom, preserves past Periods, and supports removal',
    () => {
      const repositories = makeInMemoryRepositories();
      return Effect.gen(function* () {
        yield* setUpNewUser(userId);
        const food = named(repositories.categories, 'Food & Drinks');

        yield* setBudget(
          userId,
          { categoryId: food.id, amount: 3_000_000, currency: 'IDR', effectiveFrom: '2026-11' },
          '2026-11-10',
        );
        yield* setBudget(
          userId,
          { categoryId: food.id, amount: 3_500_000, currency: 'IDR', effectiveFrom: '2026-12' },
          '2026-12-05',
        );
        yield* removeBudget(
          userId,
          { categoryId: food.id, effectiveFrom: '2027-01' },
          '2026-12-05',
        );

        const oct = yield* budgetPeriodView(userId, '2026-10', '2026-12-05');
        const nov = yield* budgetPeriodView(userId, '2026-11', '2026-12-05');
        const dec = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');
        const jan = yield* budgetPeriodView(userId, '2027-01', '2026-12-05');

        expect(oct.branches).toHaveLength(0);
        expect(nov.isPastPeriod).toBe(true);
        expect(nov.branches[0].parentBudget?.limit).toBe(3_000_000);
        expect(dec.isPastPeriod).toBe(false);
        expect(dec.branches[0].parentBudget?.limit).toBe(3_500_000);
        expect(jan.branches).toHaveLength(0);
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect('rejects past Periods, income Categories, and non-positive amounts', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const food = named(repositories.categories, 'Food & Drinks');
      const salary = named(repositories.categories, 'Salary');

      const past = yield* Effect.flip(
        setBudget(
          userId,
          { categoryId: food.id, amount: 1_000_000, currency: 'IDR', effectiveFrom: '2026-11' },
          '2026-12-05',
        ),
      );
      const pastRemove = yield* Effect.flip(
        removeBudget(userId, { categoryId: food.id, effectiveFrom: '2026-11' }, '2026-12-05'),
      );
      const income = yield* Effect.flip(
        setBudget(
          userId,
          { categoryId: salary.id, amount: 1_000_000, currency: 'IDR' },
          '2026-12-05',
        ),
      );
      const zero = yield* Effect.flip(
        setBudget(userId, { categoryId: food.id, amount: 0, currency: 'IDR' }, '2026-12-05'),
      );

      expect(past._tag).toBe('PastPeriodReadOnly');
      expect(pastRemove._tag).toBe('PastPeriodReadOnly');
      expect(income._tag).toBe('BudgetCategoryNotExpense');
      expect(zero._tag).toBe('InvalidBudgetAmount');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect(
    'rolls up parent spend without double-counting totals and flags child over-allocation',
    () => {
      const repositories = makeInMemoryRepositories();
      return Effect.gen(function* () {
        yield* setUpNewUser(userId);
        const cash = yield* addAccount(userId, {
          look: { preset: 'cash' },
          currency: 'IDR',
          startingBalance: 10_000_000,
        });
        const food = named(repositories.categories, 'Food & Drinks');
        const transport = named(repositories.categories, 'Transport');
        const shopping = named(repositories.categories, 'Shopping');
        const coffee = yield* addCategory(userId, {
          name: 'Coffee',
          kind: 'expense',
          parentId: food.id,
        });
        const groceries = yield* addCategory(userId, {
          name: 'Groceries',
          kind: 'expense',
          parentId: food.id,
        });
        const ride = yield* addCategory(userId, {
          name: 'Ride-hailing',
          kind: 'expense',
          parentId: transport.id,
        });

        yield* setBudget(
          userId,
          { categoryId: food.id, amount: 1_000_000, currency: 'IDR' },
          '2026-12-05',
        );
        yield* setBudget(
          userId,
          { categoryId: coffee.id, amount: 600_000, currency: 'IDR' },
          '2026-12-05',
        );
        yield* setBudget(
          userId,
          { categoryId: groceries.id, amount: 500_000, currency: 'IDR' },
          '2026-12-05',
        );
        yield* setBudget(
          userId,
          { categoryId: ride.id, amount: 400_000, currency: 'IDR' },
          '2026-12-05',
        );

        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: food.id,
          amount: 200_000,
          date: '2026-12-01',
          note: 'Lunch',
        });
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: coffee.id,
          amount: 500_000,
          date: '2026-12-02',
          note: 'Beans',
        });
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: ride.id,
          amount: 450_000,
          date: '2026-12-03',
          note: 'Gojek',
        });
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: shopping.id,
          amount: 150_000,
          date: '2026-12-04',
          note: 'Shirt',
        });

        repositories.resetReads();
        const view = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');

        // Statement-count fence: single-currency budgets make zero per-date rate lookups.
        expect(repositories.reads.exchangeRatesOnOrBefore).toBe(0);

        // Total budgeted = Food (1_000_000, not 1M+600k+500k) + Ride-hailing (400_000) = 1_400_000
        expect(view.totalBudgeted).toBe(1_400_000);
        // Total spent in budgeted = 200k + 500k + 450k = 1_150_000 (Shopping 150k is unbudgeted)
        expect(view.totalSpent).toBe(1_150_000);
        expect(view.totalRemaining).toBe(250_000);
        expect(view.totalStatus).toBe('near_limit');

        const foodBranch = view.branches.find((b) => b.categoryId === food.id)!;
        expect(foodBranch.parentBudget?.spent).toBe(700_000);
        expect(foodBranch.parentBudget?.status).toBe('on_track');
        expect(foodBranch.childrenExceedParent).toBe(true);
        expect(foodBranch.childrenBudgetTotal).toBe(1_100_000);

        const coffeeBudget = foodBranch.children.find((c) => c.categoryId === coffee.id)!;
        expect(coffeeBudget.spent).toBe(500_000);
        expect(coffeeBudget.status).toBe('near_limit');

        const transportBranch = view.branches.find((b) => b.categoryId === transport.id)!;
        expect(transportBranch.parentBudget).toBeNull();
        expect(transportBranch.children[0].status).toBe('over_budget');

        expect(view.unbudgeted).toEqual([
          {
            categoryId: shopping.id,
            parentId: null,
            name: 'Shopping',
            parentName: null,
            currency: 'IDR',
            spent: 150_000,
          },
        ]);

        // Respects global warning threshold change
        yield* setBudgetWarningThreshold(userId, 95);
        const updated = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');
        expect(updated.totalStatus).toBe('on_track');
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect(
    'converts cross-currency Expenses and removes Budgets when custom Category is deleted',
    () => {
      const repositories = makeInMemoryRepositories();
      return Effect.gen(function* () {
        yield* setUpNewUser(userId);
        const usd = yield* addAccount(userId, {
          look: { name: 'Wise', icon: 'card', color: '#2563eb' },
          currency: 'USD',
          startingBalance: 10_000,
        });
        const hobbies = yield* addCategory(userId, { name: 'Hobbies', kind: 'expense' });
        const shopping = named(repositories.categories, 'Shopping');

        yield* setBudget(
          userId,
          { categoryId: hobbies.id, amount: 500_000, currency: 'IDR' },
          '2026-12-05',
        );
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: usd.id,
          categoryId: hobbies.id,
          amount: 1000, // $10.00
          date: '2026-12-02',
          note: 'Game',
        });

        const noRate = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');
        expect(noRate.branches[0].parentBudget?.spent).toBeNull();

        repositories.exchangeRates.push({ date: '2026-12-05', idrPerUsd: 16_000 });
        const withFallback = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');
        expect(withFallback.branches[0].parentBudget?.spent).toBe(160_000);

        yield* deleteCategory(userId, hobbies.id, Option.some(shopping.id));
        const afterDelete = yield* budgetPeriodView(userId, '2026-12', '2026-12-05');
        expect(afterDelete.branches).toHaveLength(0);
      }).pipe(Effect.provide(repositories.layer));
    },
  );

  it.effect('computes daily safe-to-spend and pace status for the active Period', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const cash = yield* addAccount(userId, {
        look: { preset: 'cash' },
        currency: 'IDR',
        startingBalance: 5_000_000,
      });
      const food = named(repositories.categories, 'Food & Drinks');

      yield* setBudget(
        userId,
        { categoryId: food.id, amount: 3_100_000, currency: 'IDR' },
        '2026-12-10',
      );
      yield* recordTransaction(userId, {
        kind: 'expense',
        accountId: cash.id,
        categoryId: food.id,
        amount: 2_000_000,
        date: '2026-12-05',
        note: 'Groceries',
      });

      // On 2026-12-10 in a 31-day month: 10 elapsed, 22 remaining (incl. today).
      // Remaining = 1,100,000 -> 50,000/day; spent 65% vs 32% elapsed -> fast_pace.
      const view = yield* budgetPeriodView(userId, '2026-12', '2026-12-10');
      expect(view.isCurrentPeriod).toBe(true);
      expect(view.daysElapsed).toBe(10);
      expect(view.daysRemaining).toBe(22);
      expect(view.totalDailySafeToSpend).toBe(50_000);
      expect(view.totalPaceStatus).toBe('fast_pace');
      expect(view.branches[0]?.parentBudget?.dailySafeToSpend).toBe(50_000);
      expect(view.branches[0]?.parentBudget?.paceStatus).toBe('fast_pace');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('counts every Expense in a Budget without a Category', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const cash = yield* addAccount(userId, {
        look: { preset: 'cash' },
        currency: 'IDR',
        startingBalance: 5_000_000,
      });
      const food = named(repositories.categories, 'Food & Drinks');
      const shopping = named(repositories.categories, 'Shopping');
      const today = '2026-12-10';
      yield* setBudget(
        userId,
        { name: 'Monthly cap', categoryId: null, amount: 2_000_000, currency: 'IDR' },
        today,
      );
      yield* setBudget(
        userId,
        { name: 'Eating', categoryId: food.id, amount: 500_000, currency: 'IDR' },
        today,
      );
      for (const [category, amount] of [
        [food, 300_000],
        [shopping, 700_000],
      ] as const) {
        yield* recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: category.id,
          amount,
          date: '2026-12-05',
          note: '',
        });
      }

      const view = yield* budgetPeriodView(userId, '2026-12', today);
      expect(view.allSpending).toMatchObject({
        name: 'Monthly cap',
        categoryName: null,
        spent: 1_000_000,
        remaining: 1_000_000,
      });
      expect(view.branches[0]?.parentBudget).toMatchObject({
        name: 'Eating',
        categoryName: 'Food & Drinks',
        spent: 300_000,
      });
      // The all-spending Budget already includes the Category Budgets.
      expect(view.totalBudgeted).toBe(2_000_000);
      expect(view.totalSpent).toBe(1_000_000);
      expect(view.unbudgeted).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });
});
