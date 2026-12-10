import { describe, expect, it } from '@effect/vitest';
import { Effect, Layer, Logger, Option } from 'effect';

import { ExchangeRateFetchFailed } from '../../domain/exchange-rate/exchange-rate';
import type { ExchangeRate } from '../../domain/exchange-rate/exchange-rate';
import { makeFrankfurterExchangeRateSource } from '../../infrastructure/exchange-rate/frankfurter';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { ExchangeRateSource } from './exchange-rate-ports';
import {
  convert,
  ensureExchangeRate,
  latestExchangeRate,
  refreshExchangeRate,
} from './exchange-rates';

const sourceReturning = (responses: Array<ExchangeRate | Error>) =>
  Layer.succeed(ExchangeRateSource, {
    fetchLatest: () => {
      const next = responses.shift();
      return next === undefined || next instanceof Error
        ? Effect.fail(new ExchangeRateFetchFailed({ cause: next ?? 'no response' }))
        : Effect.succeed(next);
    },
  });

const collectErrors = () => {
  const errors: Array<unknown> = [];
  const layer = Logger.layer([
    Logger.make((options) => {
      if (options.logLevel === 'Error') {
        errors.push(options.message);
      }
    }),
  ]);
  return { errors, layer };
};

const stalledFetch: typeof fetch = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(init.signal?.reason ?? new Error('aborted'));
    });
  });

describe('Exchange rates', () => {
  it.effect('stores the fetched rate once per date', () => {
    const repositories = makeInMemoryRepositories();
    const friday = { date: '2026-11-27', idrPerUsd: 16_250 };
    return Effect.gen(function* () {
      yield* refreshExchangeRate();
      yield* refreshExchangeRate();

      expect(repositories.exchangeRates).toEqual([friday]);
    }).pipe(
      Effect.provide(Layer.merge(repositories.layer, sourceReturning([friday, { ...friday }]))),
    );
  });

  it.effect('keeps the previous rate and logs the error when a fetch fails', () => {
    const repositories = makeInMemoryRepositories();
    const logs = collectErrors();
    const monday = { date: '2026-11-30', idrPerUsd: 16_300 };
    return Effect.gen(function* () {
      yield* refreshExchangeRate();
      yield* refreshExchangeRate();

      expect(yield* latestExchangeRate()).toEqual(Option.some(monday));
      expect(logs.errors).toEqual([
        ['Could not fetch the IDR/USD Exchange rate: Error: Frankfurter answered 503'],
      ]);
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          repositories.layer,
          sourceReturning([monday, new Error('Frankfurter answered 503')]),
          logs.layer,
        ),
      ),
    );
  });

  it.effect('converts with the most recent stored rate', () => {
    const repositories = makeInMemoryRepositories();
    repositories.exchangeRates.push(
      { date: '2026-11-30', idrPerUsd: 16_000 },
      { date: '2026-11-27', idrPerUsd: 15_000 },
    );
    return Effect.gen(function* () {
      // US$12.50 at Rp16.000 per dollar.
      expect(yield* convert(1250, 'USD', 'IDR')).toBe(200_000);
      // Rp100.000 at Rp16.000 per dollar is US$6.25.
      expect(yield* convert(100_000, 'IDR', 'USD')).toBe(625);
      expect(yield* convert(100_000, 'IDR', 'IDR')).toBe(100_000);
    }).pipe(Effect.provide(Layer.merge(repositories.layer, sourceReturning([]))));
  });

  it.effect('fetches on demand only when no rate is stored yet', () => {
    const repositories = makeInMemoryRepositories();
    const friday = { date: '2026-11-27', idrPerUsd: 16_250 };
    const monday = { date: '2026-11-30', idrPerUsd: 16_500 };
    return Effect.gen(function* () {
      yield* ensureExchangeRate();
      yield* ensureExchangeRate();

      expect(repositories.exchangeRates).toEqual([friday]);
    }).pipe(Effect.provide(Layer.merge(repositories.layer, sourceReturning([friday, monday]))));
  });

  it.effect('refuses to convert before any rate is stored', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      const refused = yield* Effect.flip(convert(1250, 'USD', 'IDR'));
      expect(refused._tag).toBe('NoExchangeRate');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('aborts stalled upstream exchange rate fetches at the configured timeout', () =>
    Effect.gen(function* () {
      const source = yield* ExchangeRateSource;
      const failed = yield* Effect.flip(source.fetchLatest());
      expect(failed._tag).toBe('ExchangeRateFetchFailed');
    }).pipe(
      Effect.provide(makeFrankfurterExchangeRateSource({ timeoutMs: 25, fetch: stalledFetch })),
    ),
  );
});
