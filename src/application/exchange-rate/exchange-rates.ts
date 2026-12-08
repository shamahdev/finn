import { Effect, Option } from 'effect';

import { NoExchangeRate } from '../../domain/exchange-rate/exchange-rate';
import { convertAmount } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { ExchangeRateRepository, ExchangeRateSource } from './exchange-rate-ports';

// Run by the daily Cron Trigger. A failed fetch keeps the last stored rate.
export const refreshExchangeRate = Effect.fn('refreshExchangeRate')(function* () {
  const source = yield* ExchangeRateSource;
  const rates = yield* ExchangeRateRepository;
  const fetched = yield* source.fetchLatest().pipe(
    Effect.tapError((error) => Effect.logError(error.message)),
    Effect.option,
  );
  if (Option.isSome(fetched)) {
    yield* rates.save(fetched.value);
  }
});

export const ensureExchangeRate = Effect.fn('ensureExchangeRate')(function* () {
  const rates = yield* ExchangeRateRepository;
  const current = yield* rates.latest();
  if (Option.isNone(current)) {
    yield* refreshExchangeRate();
  }
});

export const latestExchangeRate = Effect.fn('latestExchangeRate')(function* () {
  const rates = yield* ExchangeRateRepository;
  return yield* rates.latest();
});

export const convert = Effect.fn('convert')(function* (
  minor: number,
  from: Currency,
  to: Currency,
) {
  if (from === to) {
    return minor;
  }
  const rate = yield* latestExchangeRate();
  if (Option.isNone(rate)) {
    return yield* Effect.fail(new NoExchangeRate());
  }
  return convertAmount(minor, from, to, rate.value);
});
