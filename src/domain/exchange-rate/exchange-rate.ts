import { Data, Schema } from 'effect';

import type { Currency } from '../money/amounts';
import { toMajorUnits, toMinorUnits } from '../money/amounts';

// A calendar date as YYYY-MM-DD.
export const IsoDate = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/, { message: 'Use a date like 2026-01-31.' }),
);

export const ExchangeRate = Schema.Struct({
  date: IsoDate,
  // Rupiah per US dollar.
  idrPerUsd: Schema.Number.check(Schema.isGreaterThan(0)),
});
export type ExchangeRate = typeof ExchangeRate.Type;

export class NoExchangeRate extends Data.TaggedError('NoExchangeRate') {
  override get message() {
    return 'Finn has no IDR/USD Exchange rate yet. Try again after the daily refresh.';
  }
}

export class ExchangeRateFetchFailed extends Data.TaggedError('ExchangeRateFetchFailed')<{
  readonly cause: unknown;
}> {
  override get message() {
    return `Could not fetch the IDR/USD Exchange rate: ${String(this.cause)}`;
  }
}

// Converts an amount in minor units, rounding to the target's minor unit (ADR 0005).
export const convertAmount = (
  minor: number,
  from: Currency,
  to: Currency,
  rate: ExchangeRate,
): number => {
  if (from === to) {
    return minor;
  }
  const major = toMajorUnits(minor, from);
  return toMinorUnits(from === 'USD' ? major * rate.idrPerUsd : major / rate.idrPerUsd, to);
};
