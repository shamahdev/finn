// Plain daily spending heatmap helper with no Effect import (ADR 0004).

import { convertAmount } from '../money/amounts';
import type { Currency } from '../money/amounts';
import type { Period } from '../period/period';
import { addDays } from '../schedule/recurrence';

export type HeatmapIntensity = 0 | 1 | 2 | 3 | 4;

export type SpendingHeatmapDay = {
  readonly date: string;
  readonly dayOfMonth: number;
  readonly amount: number;
  readonly count: number;
  readonly level: HeatmapIntensity;
};

export type SpendingHeatmapView = {
  readonly currency: Currency;
  readonly days: ReadonlyArray<SpendingHeatmapDay>;
  readonly maxDailySpend: number;
  readonly activeDays: number;
  readonly peakDay: { readonly date: string; readonly amount: number } | null;
};

export type HeatmapTransactionLike = {
  readonly kind: 'expense' | 'income' | 'transfer' | 'adjustment';
  readonly date: string;
  readonly accountId: string;
  readonly amount: number;
};

const intensityOf = (amount: number, max: number): HeatmapIntensity => {
  if (amount <= 0 || max <= 0) {
    return 0;
  }
  const ratio = amount / max;
  if (ratio <= 0.25) {
    return 1;
  }
  if (ratio <= 0.5) {
    return 2;
  }
  if (ratio <= 0.75) {
    return 3;
  }
  return 4;
};

export const buildSpendingHeatmap = (input: {
  readonly period: Period;
  readonly transactions: ReadonlyArray<HeatmapTransactionLike>;
  readonly currencyOf: (accountId: string) => Currency;
  readonly defaultCurrency: Currency;
  readonly latestRate: { readonly idrPerUsd: number } | null;
}): SpendingHeatmapView => {
  const byDate = new Map<string, { amount: number; count: number }>();

  for (const tx of input.transactions) {
    if (tx.kind !== 'expense') {
      continue;
    }
    const txCurrency = input.currencyOf(tx.accountId);
    let converted = tx.amount;
    if (txCurrency !== input.defaultCurrency) {
      if (input.latestRate === null) {
        continue;
      }
      converted = convertAmount(tx.amount, txCurrency, input.defaultCurrency, input.latestRate);
    }
    const current = byDate.get(tx.date) ?? { amount: 0, count: 0 };
    byDate.set(tx.date, { amount: current.amount + converted, count: current.count + 1 });
  }

  let maxDailySpend = 0;
  let activeDays = 0;
  let peakDay: { readonly date: string; readonly amount: number } | null = null;

  const rawDays: Array<{ date: string; amount: number; count: number }> = [];
  for (let cursor = input.period.start; cursor <= input.period.end; cursor = addDays(cursor, 1)) {
    const entry = byDate.get(cursor) ?? { amount: 0, count: 0 };
    rawDays.push({ date: cursor, ...entry });
    if (entry.amount > 0) {
      activeDays += 1;
    }
    if (entry.amount > maxDailySpend) {
      maxDailySpend = entry.amount;
      peakDay = { date: cursor, amount: entry.amount };
    }
  }

  return {
    currency: input.defaultCurrency,
    days: rawDays.map((d) => ({
      date: d.date,
      dayOfMonth: Number(d.date.slice(8, 10)),
      amount: d.amount,
      count: d.count,
      level: intensityOf(d.amount, maxDailySpend),
    })),
    maxDailySpend,
    activeDays,
    peakDay,
  };
};
