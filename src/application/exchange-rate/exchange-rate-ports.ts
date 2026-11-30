import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type {
  ExchangeRate,
  ExchangeRateFetchFailed,
} from '../../domain/exchange-rate/exchange-rate';

export class ExchangeRateRepository extends Context.Service<
  ExchangeRateRepository,
  {
    // Keeps the first rate stored for a date, so a repeat run adds nothing.
    readonly save: (rate: ExchangeRate) => Effect.Effect<void>;
    readonly latest: () => Effect.Effect<Option.Option<ExchangeRate>>;
    // The rate in use on a date: the latest one published on or before it.
    readonly onOrBefore: (date: string) => Effect.Effect<Option.Option<ExchangeRate>>;
  }
>()('ExchangeRateRepository') {}

export class ExchangeRateSource extends Context.Service<
  ExchangeRateSource,
  {
    readonly fetchLatest: () => Effect.Effect<ExchangeRate, ExchangeRateFetchFailed>;
  }
>()('ExchangeRateSource') {}
