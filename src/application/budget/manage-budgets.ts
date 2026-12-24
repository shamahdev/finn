import { Effect, Option } from 'effect';

import {
  BudgetCategoryNotExpense,
  InvalidBudgetAmount,
  PastPeriodReadOnly,
} from '../../domain/budget/budget';
import { computeBudgetPeriodView } from '../../domain/budget/budget-summary';
import type { ExchangeRateValue } from '../../domain/budget/budget-summary';
import { CategoryNotFound } from '../../domain/category/category';
import type { CategoryId } from '../../domain/category/category';
import type { Currency } from '../../domain/money/money';
import { periodNamed, periodOf } from '../../domain/period/period';
import type { UserId } from '../../domain/user/user';
import { AccountRepository } from '../account/account-repository';
import { CategoryRepository } from '../category/category-repository';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { TransactionRepository } from '../transaction/transaction-repository';
import { UserSettingsRepository } from '../user-settings/user-settings-repository';
import { BudgetRepository } from './budget-repository';

const findOwnedExpenseCategory = Effect.fn('findOwnedExpenseCategory')(function* (
  userId: UserId,
  categoryId: CategoryId,
) {
  const categories = yield* CategoryRepository;
  const found = yield* categories.find(userId, categoryId);
  const category = yield* Option.match(found, {
    onNone: () => Effect.fail(new CategoryNotFound()),
    onSome: Effect.succeed,
  });
  if (category.kind !== 'expense') {
    return yield* Effect.fail(new BudgetCategoryNotExpense());
  }
  return category;
});

// The Category a Budget covers, or null for all spending.
const budgetedCategory = (userId: UserId, categoryId: CategoryId | null) =>
  categoryId === null ? Effect.succeed(null) : findOwnedExpenseCategory(userId, categoryId);

const defaultName = (category: { readonly name: string } | null) =>
  category?.name ?? 'All spending';

export const budgetPeriodView = Effect.fn('budgetPeriodView')(function* (
  userId: UserId,
  periodKey: string | undefined,
  today: string,
) {
  const settingsRepo = yield* UserSettingsRepository;
  const categoriesRepo = yield* CategoryRepository;
  const budgetsRepo = yield* BudgetRepository;
  const accountsRepo = yield* AccountRepository;
  const transactionsRepo = yield* TransactionRepository;
  const ratesRepo = yield* ExchangeRateRepository;

  const settings = yield* settingsRepo.get(userId);
  const currentPeriod = periodOf(today, settings.periodStartDay);
  const period = periodKey ? periodNamed(periodKey, settings.periodStartDay) : currentPeriod;

  const [categories, entries, accounts, transactions, latestRateOption] = yield* Effect.all(
    [
      categoriesRepo.listFor(userId),
      budgetsRepo.listFor(userId),
      accountsRepo.listFor(userId),
      transactionsRepo.listBetween(userId, period.start, period.end),
      ratesRepo.latest(),
    ],
    { concurrency: 'unbounded' },
  );

  const latestRate: ExchangeRateValue | null = Option.getOrNull(latestRateOption);
  const accountCurrency = new Map(accounts.map((a) => [a.id, a.currency]));
  const expenses = transactions.flatMap((t) => {
    if (t.kind !== 'expense') {
      return [];
    }
    const currency = accountCurrency.get(t.accountId);
    if (!currency) {
      return [];
    }
    return [{ categoryId: t.categoryId, amount: t.amount, currency, date: t.date }];
  });

  const budgetCurrencies = new Set(
    entries.flatMap((entry) => (entry.currency ? [entry.currency] : [])),
  );
  const uniqueDates =
    budgetCurrencies.size === 0
      ? []
      : [
          ...new Set(
            expenses
              .filter(
                (expense) => budgetCurrencies.size > 1 || !budgetCurrencies.has(expense.currency),
              )
              .map((e) => e.date),
          ),
        ];
  const rateEntries =
    uniqueDates.length === 0
      ? []
      : yield* Effect.all(
          uniqueDates.map((date) =>
            ratesRepo
              .onOrBefore(date)
              .pipe(
                Effect.map((rate): readonly [string, ExchangeRateValue | null] => [
                  date,
                  Option.getOrElse(rate, () => latestRate),
                ]),
              ),
          ),
          { concurrency: 'unbounded' },
        );
  const rateByDate = new Map<string, ExchangeRateValue | null>(rateEntries);

  return computeBudgetPeriodView({
    period,
    currentPeriodKey: currentPeriod.key,
    today,
    categories,
    entries,
    expenses,
    rateForDate: (date) => rateByDate.get(date) ?? latestRate,
    latestRate,
    defaultCurrency: settings.currency,
    warningThreshold: settings.budgetWarningThreshold,
  });
});

// A Category holds one Budget at a time, and so does all spending, so setting
// one again changes it from `effectiveFrom` on.
export const setBudget = Effect.fn('setBudget')(function* (
  userId: UserId,
  input: {
    // Defaults to the Category's name.
    readonly name?: string;
    readonly categoryId: CategoryId | null;
    readonly amount: number;
    readonly currency: Currency;
    readonly effectiveFrom?: string;
  },
  today: string,
) {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    return yield* Effect.fail(new InvalidBudgetAmount());
  }
  const category = yield* budgetedCategory(userId, input.categoryId);
  const settings = yield* (yield* UserSettingsRepository).get(userId);
  const currentPeriodKey = periodOf(today, settings.periodStartDay).key;
  const effectiveFrom = input.effectiveFrom ?? currentPeriodKey;
  if (effectiveFrom < currentPeriodKey) {
    return yield* Effect.fail(new PastPeriodReadOnly());
  }
  const budgets = yield* BudgetRepository;
  return yield* budgets.upsert({
    userId,
    name: input.name?.trim() || defaultName(category),
    categoryId: category?.id ?? null,
    effectiveFrom,
    amount: input.amount,
    currency: input.currency,
  });
});

export const removeBudget = Effect.fn('removeBudget')(function* (
  userId: UserId,
  input: {
    readonly categoryId: CategoryId | null;
    readonly effectiveFrom?: string;
  },
  today: string,
) {
  const category = yield* budgetedCategory(userId, input.categoryId);
  const settings = yield* (yield* UserSettingsRepository).get(userId);
  const currentPeriodKey = periodOf(today, settings.periodStartDay).key;
  const effectiveFrom = input.effectiveFrom ?? currentPeriodKey;
  if (effectiveFrom < currentPeriodKey) {
    return yield* Effect.fail(new PastPeriodReadOnly());
  }
  const budgets = yield* BudgetRepository;
  return yield* budgets.upsert({
    userId,
    name: defaultName(category),
    categoryId: category?.id ?? null,
    effectiveFrom,
    amount: null,
    currency: null,
  });
});
