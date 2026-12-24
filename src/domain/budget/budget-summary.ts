// Plain helpers with no Effect import, so client code can share types (ADR 0004).

import type { CategoryLike } from '../category/category-tree';
import { buildCategoryTree, categoryMap } from '../category/category-tree';
import { convertAmount } from '../money/amounts';
import type { Currency } from '../money/amounts';
import type { Period } from '../period/period';

export type BudgetStatus = 'on_track' | 'near_limit' | 'over_budget';
export type BudgetPaceStatus = 'under_pace' | 'on_pace' | 'fast_pace';

export type BudgetEntryLike = {
  readonly name: string;
  readonly categoryId: string | null;
  readonly effectiveFrom: string;
  readonly currency: Currency | null;
  readonly amount: number | null;
};

export type ActiveBudget = {
  readonly name: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly effectiveFrom: string;
};

export type BudgetExpenseInput = {
  readonly categoryId: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly date: string;
};

export type ExchangeRateValue = { readonly idrPerUsd: number };

export type BudgetItemView = {
  // Null for the Budget that covers all spending.
  readonly categoryId: string | null;
  readonly parentId: string | null;
  readonly name: string;
  readonly categoryName: string | null;
  readonly hidden: boolean;
  readonly limit: number;
  readonly currency: Currency;
  readonly effectiveFrom: string;
  readonly spent: number | null;
  readonly remaining: number | null;
  readonly percent: number | null;
  readonly status: BudgetStatus | null;
  readonly dailySafeToSpend: number | null;
  readonly paceStatus: BudgetPaceStatus | null;
};

export type BudgetBranchView = {
  readonly categoryId: string;
  readonly name: string;
  readonly hidden: boolean;
  readonly parentBudget: BudgetItemView | null;
  readonly children: ReadonlyArray<BudgetItemView>;
  readonly childrenBudgetTotal: number | null;
  readonly childrenExceedParent: boolean;
};

export type UnbudgetedExpenseView = {
  readonly categoryId: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly parentName: string | null;
  readonly currency: Currency;
  readonly spent: number;
};

export type BudgetPeriodView = {
  readonly period: Period;
  readonly currentPeriodKey: string;
  readonly isPastPeriod: boolean;
  readonly isCurrentPeriod: boolean;
  readonly totalDays: number;
  readonly daysElapsed: number;
  readonly daysRemaining: number;
  readonly timeProgressPercent: number;
  readonly defaultCurrency: Currency;
  readonly warningThreshold: number;
  readonly totalBudgeted: number | null;
  readonly totalSpent: number | null;
  readonly totalRemaining: number | null;
  readonly totalPercent: number | null;
  readonly totalStatus: BudgetStatus | null;
  readonly totalDailySafeToSpend: number | null;
  readonly totalPaceStatus: BudgetPaceStatus | null;
  readonly hasBudgets: boolean;
  readonly allSpending: BudgetItemView | null;
  readonly branches: ReadonlyArray<BudgetBranchView>;
  readonly unbudgeted: ReadonlyArray<UnbudgetedExpenseView>;
};

const dayNumber = (date: string) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

const computePeriodDays = (period: Period, today: string) => {
  const startDay = dayNumber(period.start);
  const endDay = dayNumber(period.end);
  const totalDays = Math.max(1, endDay - startDay + 1);
  if (today < period.start) {
    return { totalDays, daysElapsed: 0, daysRemaining: totalDays, timeProgressPercent: 0 };
  }
  if (today > period.end) {
    return { totalDays, daysElapsed: totalDays, daysRemaining: 0, timeProgressPercent: 100 };
  }
  const todayNum = dayNumber(today);
  const daysElapsed = todayNum - startDay + 1;
  const daysRemaining = endDay - todayNum + 1;
  return {
    totalDays,
    daysElapsed,
    daysRemaining,
    timeProgressPercent: Math.round((daysElapsed / totalDays) * 100),
  };
};

export const budgetPaceStatus = (
  spent: number,
  limit: number,
  daysElapsed: number,
  totalDays: number,
): BudgetPaceStatus => {
  if (spent > limit) {
    return 'fast_pace';
  }
  const spendRatio = spent / limit;
  const timeRatio = daysElapsed / totalDays;
  if (spendRatio > timeRatio + 0.1) {
    return 'fast_pace';
  }
  if (spendRatio < timeRatio - 0.1) {
    return 'under_pace';
  }
  return 'on_pace';
};

export const budgetStatus = (
  spent: number,
  limit: number,
  warningThreshold: number,
): BudgetStatus => {
  if (spent > limit) {
    return 'over_budget';
  }
  if (spent * 100 >= limit * warningThreshold) {
    return 'near_limit';
  }
  return 'on_track';
};

export const resolveEffectiveBudget = (
  entries: ReadonlyArray<BudgetEntryLike>,
  categoryId: string | null,
  periodKey: string,
): ActiveBudget | null => {
  let latest: BudgetEntryLike | null = null;
  for (const entry of entries) {
    if (entry.categoryId !== categoryId || entry.effectiveFrom > periodKey) {
      continue;
    }
    if (latest === null || entry.effectiveFrom > latest.effectiveFrom) {
      latest = entry;
    }
  }
  if (latest === null || latest.amount === null || latest.currency === null) {
    return null;
  }
  return {
    name: latest.name,
    amount: latest.amount,
    currency: latest.currency,
    effectiveFrom: latest.effectiveFrom,
  };
};

const sumExpensesInCurrency = (
  expenses: ReadonlyArray<BudgetExpenseInput>,
  targetCurrency: Currency,
  rateForDate: (date: string) => ExchangeRateValue | null,
): number | null => {
  let total = 0;
  for (const expense of expenses) {
    if (expense.currency === targetCurrency) {
      total += expense.amount;
      continue;
    }
    const rate = rateForDate(expense.date);
    if (rate === null) {
      return null;
    }
    total += convertAmount(expense.amount, expense.currency, targetCurrency, rate);
  }
  return total;
};

const buildBudgetItem = (
  category: CategoryLike | null,
  active: ActiveBudget,
  expenses: ReadonlyArray<BudgetExpenseInput>,
  rateForDate: (date: string) => ExchangeRateValue | null,
  warningThreshold: number,
  pacing: {
    readonly isCurrentPeriod: boolean;
    readonly daysElapsed: number;
    readonly daysRemaining: number;
    readonly totalDays: number;
  },
): BudgetItemView => {
  const spent = sumExpensesInCurrency(expenses, active.currency, rateForDate);
  const remaining = spent === null ? null : active.amount - spent;
  const percent = spent === null ? null : Math.round((spent / active.amount) * 100);
  const status = spent === null ? null : budgetStatus(spent, active.amount, warningThreshold);
  const dailySafeToSpend =
    remaining === null || pacing.daysRemaining <= 0
      ? null
      : Math.max(0, Math.floor(remaining / pacing.daysRemaining));
  const paceStatus =
    !pacing.isCurrentPeriod || spent === null
      ? null
      : budgetPaceStatus(spent, active.amount, pacing.daysElapsed, pacing.totalDays);
  return {
    categoryId: category?.id ?? null,
    parentId: category?.parentId ?? null,
    name: active.name,
    categoryName: category?.name ?? null,
    hidden: category?.hidden ?? false,
    limit: active.amount,
    currency: active.currency,
    effectiveFrom: active.effectiveFrom,
    spent,
    remaining,
    percent,
    status,
    dailySafeToSpend,
    paceStatus,
  };
};

export const computeBudgetPeriodView = (input: {
  readonly period: Period;
  readonly currentPeriodKey: string;
  readonly today: string;
  readonly categories: ReadonlyArray<CategoryLike>;
  readonly entries: ReadonlyArray<BudgetEntryLike>;
  readonly expenses: ReadonlyArray<BudgetExpenseInput>;
  readonly rateForDate: (date: string) => ExchangeRateValue | null;
  readonly latestRate: ExchangeRateValue | null;
  readonly defaultCurrency: Currency;
  readonly warningThreshold: number;
}): BudgetPeriodView => {
  const isCurrentPeriod = input.period.key === input.currentPeriodKey;
  const dayMetrics = computePeriodDays(input.period, input.today);
  const pacing = { isCurrentPeriod, ...dayMetrics };
  const expenseCategories = input.categories.filter((c) => c.kind === 'expense');
  const byId = categoryMap(expenseCategories);
  const tree = buildCategoryTree(expenseCategories);

  const expensesByCategory = new Map<string, Array<BudgetExpenseInput>>();
  for (const expense of input.expenses) {
    const list = expensesByCategory.get(expense.categoryId) ?? [];
    list.push(expense);
    expensesByCategory.set(expense.categoryId, list);
  }

  const activeByCategory = new Map<string, ActiveBudget>();
  for (const category of expenseCategories) {
    const active = resolveEffectiveBudget(input.entries, category.id, input.period.key);
    if (active !== null) {
      activeByCategory.set(category.id, active);
    }
  }

  const allSpendingActive = resolveEffectiveBudget(input.entries, null, input.period.key);
  const allSpending =
    allSpendingActive === null
      ? null
      : buildBudgetItem(
          null,
          allSpendingActive,
          input.expenses,
          input.rateForDate,
          input.warningThreshold,
          pacing,
        );

  const branches: Array<BudgetBranchView> = [];
  let totalBudgeted: number | null = 0;
  const coveredExpenses: Array<BudgetExpenseInput> = [];

  const addToTotalBudgeted = (amount: number, currency: Currency) => {
    if (totalBudgeted === null) {
      return;
    }
    if (currency === input.defaultCurrency) {
      totalBudgeted += amount;
      return;
    }
    if (input.latestRate === null) {
      totalBudgeted = null;
      return;
    }
    totalBudgeted += convertAmount(amount, currency, input.defaultCurrency, input.latestRate);
  };

  if (allSpending !== null) {
    addToTotalBudgeted(allSpending.limit, allSpending.currency);
    coveredExpenses.push(...input.expenses);
  }

  for (const node of tree) {
    const parentActive = activeByCategory.get(node.category.id) ?? null;
    const branchExpenses = [
      ...(expensesByCategory.get(node.category.id) ?? []),
      ...node.children.flatMap((child) => expensesByCategory.get(child.id) ?? []),
    ];

    const parentBudget =
      parentActive === null
        ? null
        : buildBudgetItem(
            node.category,
            parentActive,
            branchExpenses,
            input.rateForDate,
            input.warningThreshold,
            pacing,
          );

    const budgetedChildren: Array<BudgetItemView> = [];
    for (const child of node.children) {
      const childActive = activeByCategory.get(child.id);
      if (!childActive) {
        continue;
      }
      budgetedChildren.push(
        buildBudgetItem(
          child,
          childActive,
          expensesByCategory.get(child.id) ?? [],
          input.rateForDate,
          input.warningThreshold,
          pacing,
        ),
      );
    }

    if (parentBudget === null && budgetedChildren.length === 0) {
      continue;
    }

    // Avoid double-counting: the all-spending Budget supplies the limit for
    // everything, and a budgeted parent supplies it for its whole branch.
    if (allSpending === null && parentBudget !== null) {
      addToTotalBudgeted(parentBudget.limit, parentBudget.currency);
      coveredExpenses.push(...branchExpenses);
    } else if (allSpending === null) {
      for (const childBudget of budgetedChildren) {
        addToTotalBudgeted(childBudget.limit, childBudget.currency);
        coveredExpenses.push(...(expensesByCategory.get(childBudget.categoryId ?? '') ?? []));
      }
    }

    let childrenBudgetTotal: number | null = null;
    if (parentBudget !== null && budgetedChildren.length > 0) {
      let sum: number | null = 0;
      for (const childBudget of budgetedChildren) {
        if (sum === null) {
          break;
        }
        if (childBudget.currency === parentBudget.currency) {
          sum += childBudget.limit;
        } else if (input.latestRate === null) {
          sum = null;
        } else {
          sum += convertAmount(
            childBudget.limit,
            childBudget.currency,
            parentBudget.currency,
            input.latestRate,
          );
        }
      }
      childrenBudgetTotal = sum;
    }

    branches.push({
      categoryId: node.category.id,
      name: node.category.name,
      hidden: node.category.hidden,
      parentBudget,
      children: budgetedChildren,
      childrenBudgetTotal,
      childrenExceedParent:
        parentBudget !== null &&
        childrenBudgetTotal !== null &&
        childrenBudgetTotal > parentBudget.limit,
    });
  }

  const hasBudgets = allSpending !== null || branches.length > 0;

  // Expenses not covered by the all-spending Budget, their own or their parent's.
  const unbudgetedTotals = new Map<string, UnbudgetedExpenseView>();
  for (const expense of input.expenses) {
    const category = byId.get(expense.categoryId);
    if (!category) {
      continue;
    }
    const coveredBySelf = activeByCategory.has(category.id);
    const coveredByParent = category.parentId !== null && activeByCategory.has(category.parentId);
    if (allSpending !== null || coveredBySelf || coveredByParent) {
      continue;
    }
    const key = `${category.id}:${expense.currency}`;
    const existing = unbudgetedTotals.get(key);
    const parentName =
      category.parentId !== null ? (byId.get(category.parentId)?.name ?? null) : null;
    unbudgetedTotals.set(key, {
      categoryId: category.id,
      parentId: category.parentId,
      name: category.name,
      parentName,
      currency: expense.currency,
      spent: (existing?.spent ?? 0) + expense.amount,
    });
  }

  const totalSpent = !hasBudgets
    ? 0
    : sumExpensesInCurrency(coveredExpenses, input.defaultCurrency, input.rateForDate);
  const totalRemaining =
    totalBudgeted === null || totalSpent === null ? null : totalBudgeted - totalSpent;
  const totalPercent =
    totalBudgeted === null || totalSpent === null || totalBudgeted === 0
      ? null
      : Math.round((totalSpent / totalBudgeted) * 100);
  const totalStatus =
    totalBudgeted === null || totalSpent === null || totalBudgeted === 0
      ? null
      : budgetStatus(totalSpent, totalBudgeted, input.warningThreshold);

  const totalDailySafeToSpend =
    totalRemaining === null || dayMetrics.daysRemaining <= 0 || !hasBudgets
      ? null
      : Math.max(0, Math.floor(totalRemaining / dayMetrics.daysRemaining));
  const totalPaceStatus =
    !isCurrentPeriod ||
    totalBudgeted === null ||
    totalSpent === null ||
    totalBudgeted === 0 ||
    !hasBudgets
      ? null
      : budgetPaceStatus(totalSpent, totalBudgeted, dayMetrics.daysElapsed, dayMetrics.totalDays);

  return {
    period: input.period,
    currentPeriodKey: input.currentPeriodKey,
    isPastPeriod: input.period.key < input.currentPeriodKey,
    isCurrentPeriod,
    ...dayMetrics,
    defaultCurrency: input.defaultCurrency,
    warningThreshold: input.warningThreshold,
    totalBudgeted: hasBudgets ? totalBudgeted : 0,
    totalSpent,
    totalRemaining,
    totalPercent,
    totalStatus,
    totalDailySafeToSpend,
    totalPaceStatus,
    hasBudgets,
    allSpending,
    branches,
    unbudgeted: [...unbudgetedTotals.values()].sort((a, b) => b.spent - a.spent),
  };
};
