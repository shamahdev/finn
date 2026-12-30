import type { AccountId } from '../account/account';
import type { CategoryId } from '../category/category';
import { convertAmount } from '../money/amounts';
import type { Currency } from '../money/money';
import type { IsoDate } from '../period/period';
import { addDays } from '../schedule/recurrence';
import type { Transaction } from './transaction';

export type CategoryTotal = {
  readonly categoryId: CategoryId;
  readonly kind: 'expense' | 'income';
  readonly currency: Currency;
  readonly total: number;
};

export type SpendingComparison = {
  readonly current: number | null;
  readonly previous: number | null;
  readonly delta: number | null;
  readonly deltaPercent: number | null;
  readonly currency: Currency;
};

const sumExpensesInCurrency = (
  transactions: Iterable<Transaction>,
  currencyOf: (accountId: AccountId) => Currency,
  targetCurrency: Currency,
  rate: { readonly idrPerUsd: number } | null,
): number | null => {
  let total = 0;
  for (const transaction of transactions) {
    if (transaction.kind !== 'expense') {
      continue;
    }
    const currency = currencyOf(transaction.accountId);
    if (currency === targetCurrency) {
      total += transaction.amount;
      continue;
    }
    if (!rate) {
      return null;
    }
    total += convertAmount(transaction.amount, currency, targetCurrency, rate);
  }
  return total;
};

export const computeSpendingComparison = (input: {
  readonly currentTransactions: Iterable<Transaction>;
  readonly previousTransactions: Iterable<Transaction>;
  readonly currencyOf: (accountId: AccountId) => Currency;
  readonly targetCurrency: Currency;
  readonly rate: { readonly idrPerUsd: number } | null;
}): SpendingComparison => {
  const current = sumExpensesInCurrency(
    input.currentTransactions,
    input.currencyOf,
    input.targetCurrency,
    input.rate,
  );
  const previous = sumExpensesInCurrency(
    input.previousTransactions,
    input.currencyOf,
    input.targetCurrency,
    input.rate,
  );
  if (current === null || previous === null) {
    return {
      current,
      previous,
      delta: null,
      deltaPercent: null,
      currency: input.targetCurrency,
    };
  }
  const delta = current - previous;
  const deltaPercent = previous > 0 ? Math.round((delta / previous) * 100) : null;
  return {
    current,
    previous,
    delta,
    deltaPercent,
    currency: input.targetCurrency,
  };
};

// Expenses added up day by day from `start` to `end`, both inclusive. Null when
// one needs an Exchange rate and there is none.
export const cumulativeSpending = (input: {
  readonly transactions: ReadonlyArray<Transaction>;
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly currencyOf: (accountId: AccountId) => Currency;
  readonly targetCurrency: Currency;
  readonly rate: { readonly idrPerUsd: number } | null;
}): ReadonlyArray<number> | null => {
  const byDate = new Map<IsoDate, Array<Transaction>>();
  for (const transaction of input.transactions) {
    byDate.set(transaction.date, [...(byDate.get(transaction.date) ?? []), transaction]);
  }
  const totals: Array<number> = [];
  let total = 0;
  for (let date = input.start; date <= input.end; date = addDays(date, 1)) {
    const spent = sumExpensesInCurrency(
      byDate.get(date) ?? [],
      input.currencyOf,
      input.targetCurrency,
      input.rate,
    );
    if (spent === null) {
      return null;
    }
    total += spent;
    totals.push(total);
  }
  return totals;
};

// Income minus expenses per currency, without Transfers and Adjustments.
export const netByCurrency = (
  transactions: Iterable<Transaction>,
  currencyOf: (accountId: AccountId) => Currency,
): ReadonlyArray<readonly [Currency, number]> => {
  const totals = new Map<Currency, number>();
  for (const { kind, accountId, amount } of transactions) {
    if (kind === 'expense' || kind === 'income') {
      const currency = currencyOf(accountId);
      totals.set(currency, (totals.get(currency) ?? 0) + (kind === 'income' ? amount : -amount));
    }
  }
  return [...totals];
};

// Income and expense totals per Category and currency. Transfers and
// Adjustments move money without earning or spending it, so they are left out.
export const summarizePeriod = (
  transactions: Iterable<Transaction>,
  currencyOf: (accountId: AccountId) => Currency,
): ReadonlyArray<CategoryTotal> => {
  const totals = new Map<string, CategoryTotal>();
  for (const transaction of transactions) {
    if (transaction.kind !== 'expense' && transaction.kind !== 'income') {
      continue;
    }
    const currency = currencyOf(transaction.accountId);
    const key = `${transaction.categoryId}:${currency}`;
    const current = totals.get(key);
    totals.set(key, {
      categoryId: transaction.categoryId,
      kind: transaction.kind,
      currency,
      total: (current?.total ?? 0) + transaction.amount,
    });
  }
  return [...totals.values()].sort((a, b) => b.total - a.total);
};
