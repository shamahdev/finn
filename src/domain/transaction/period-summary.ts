import type { AccountId } from '../account/account';
import type { CategoryId } from '../category/category';
import type { Currency } from '../money/money';
import type { Transaction } from './transaction';

export type CategoryTotal = {
  readonly categoryId: CategoryId;
  readonly kind: 'expense' | 'income';
  readonly currency: Currency;
  readonly total: number;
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
