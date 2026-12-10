import { Effect, Layer, Schema } from 'effect';

import { ExchangeRateSource } from '../../application/exchange-rate/exchange-rate-ports';
import { ExchangeRateFetchFailed, IsoDate } from '../../domain/exchange-rate/exchange-rate';

const latestUrl = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR';

export const FRANKFURTER_TIMEOUT_MS = 5000;

const FrankfurterLatest = Schema.Struct({
  date: IsoDate,
  rates: Schema.Struct({ IDR: Schema.Number.check(Schema.isGreaterThan(0)) }),
});

export const makeFrankfurterExchangeRateSource = (options?: {
  readonly timeoutMs?: number;
  readonly fetch?: typeof fetch;
}) => {
  const timeoutMs = options?.timeoutMs ?? FRANKFURTER_TIMEOUT_MS;
  const fetchImpl = options?.fetch ?? fetch;

  return Layer.succeed(ExchangeRateSource, {
    fetchLatest: () =>
      Effect.tryPromise({
        try: async () => {
          const response = await fetchImpl(latestUrl, {
            headers: { accept: 'application/json' },
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!response.ok) {
            throw new Error(`Frankfurter answered ${response.status}`);
          }
          const body = Schema.decodeUnknownSync(FrankfurterLatest)(await response.json());
          return { date: body.date, idrPerUsd: body.rates.IDR };
        },
        catch: (cause) => new ExchangeRateFetchFailed({ cause }),
      }),
  });
};

export const FrankfurterExchangeRateSource = makeFrankfurterExchangeRateSource();
