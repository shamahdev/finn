// Plain net worth history helper with no Effect import (ADR 0004).

import { convertAmount } from '../money/amounts';
import type { Currency } from '../money/amounts';
import { shiftPeriod } from '../period/period';
import type { Period } from '../period/period';

export type NetWorthPoint = {
  readonly key: string;
  readonly label: string;
  readonly date: string;
  readonly netWorth: number | null;
};

export type NetWorthHistoryView = {
  readonly points: ReadonlyArray<NetWorthPoint>;
  readonly delta: number | null;
  readonly deltaPercent: number | null;
};

type AccountLike = {
  readonly id: string;
  readonly currency: Currency;
  readonly balance: number;
};

type TransactionLike =
  | {
      readonly id: string;
      readonly kind: 'expense' | 'income' | 'adjustment';
      readonly date: string;
      readonly accountId: string;
      readonly amount: number;
    }
  | {
      readonly id: string;
      readonly kind: 'transfer';
      readonly date: string;
      readonly accountId: string;
      readonly amount: number;
      readonly toAccountId: string;
      readonly toAmount: number;
    };

type DebtLike = {
  readonly start: string;
  readonly currency: Currency;
  readonly installments: ReadonlyArray<{
    readonly amount: number;
    readonly paidBy: string | null;
  }>;
};

const shortMonthLabel = (periodKey: string) => {
  const [year = 2026, month = 1] = periodKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  });
};

export const periodHistoryDates = (
  currentPeriod: Period,
  periodStartDay: number,
  today: string,
  count = 6,
): ReadonlyArray<{ readonly key: string; readonly label: string; readonly date: string }> => {
  const result: Array<{ readonly key: string; readonly label: string; readonly date: string }> = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const p = offset === 0 ? currentPeriod : shiftPeriod(currentPeriod, -offset, periodStartDay);
    const date = offset === 0 && today < p.end ? today : p.end;
    result.push({ key: p.key, label: shortMonthLabel(p.key), date });
  }
  return result;
};

export const computeNetWorthHistory = (input: {
  readonly dates: ReadonlyArray<{
    readonly key: string;
    readonly label: string;
    readonly date: string;
  }>;
  readonly accounts: ReadonlyArray<AccountLike>;
  readonly transactionsAfterEarliest: ReadonlyArray<TransactionLike>;
  readonly debts: ReadonlyArray<DebtLike>;
  readonly latestRate: { readonly idrPerUsd: number } | null;
}): NetWorthHistoryView => {
  const txDateById = new Map<string, string>();
  for (const tx of input.transactionsAfterEarliest) {
    txDateById.set(tx.id, tx.date);
  }

  const points: Array<NetWorthPoint> = input.dates.map((point) => {
    const balances = new Map<string, number>(input.accounts.map((a) => [a.id, a.balance]));

    for (const tx of input.transactionsAfterEarliest) {
      if (tx.date <= point.date) {
        continue;
      }
      if (tx.kind === 'transfer') {
        balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) + tx.amount);
        balances.set(tx.toAccountId, (balances.get(tx.toAccountId) ?? 0) - tx.toAmount);
      } else if (tx.kind === 'expense') {
        balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) + tx.amount);
      } else {
        balances.set(tx.accountId, (balances.get(tx.accountId) ?? 0) - tx.amount);
      }
    }

    let totalIdr: number | null = 0;
    const addInIdr = (amount: number, currency: Currency) => {
      if (totalIdr === null) {
        return;
      }
      if (currency === 'IDR') {
        totalIdr += amount;
        return;
      }
      if (input.latestRate === null) {
        totalIdr = null;
        return;
      }
      totalIdr += convertAmount(amount, 'USD', 'IDR', input.latestRate);
    };

    for (const acc of input.accounts) {
      const bal = balances.get(acc.id) ?? 0;
      if (bal !== 0) {
        addInIdr(bal, acc.currency);
      }
    }

    for (const debt of input.debts) {
      if (debt.start > point.date) {
        continue;
      }
      let remaining = 0;
      for (const inst of debt.installments) {
        if (inst.paidBy === null) {
          remaining += inst.amount;
        } else {
          const paidDate = txDateById.get(inst.paidBy);
          if (paidDate !== undefined && paidDate > point.date) {
            remaining += inst.amount;
          }
        }
      }
      if (remaining > 0) {
        addInIdr(-remaining, debt.currency);
      }
    }

    return {
      key: point.key,
      label: point.label,
      date: point.date,
      netWorth: totalIdr,
    };
  });

  const latest = points.at(-1)?.netWorth ?? null;
  const previous = points.at(-2)?.netWorth ?? null;
  const delta = latest !== null && previous !== null ? latest - previous : null;
  const deltaPercent =
    delta !== null && previous !== null && previous !== 0
      ? Math.round((delta / Math.abs(previous)) * 100)
      : null;

  return { points, delta, deltaPercent };
};
