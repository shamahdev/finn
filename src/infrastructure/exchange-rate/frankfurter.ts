import { Effect, Layer, Schema } from 'effect';

import { ExchangeRateSource } from '../../application/exchange-rate/exchange-rate-ports';
import { ExchangeRateFetchFailed, IsoDate } from '../../domain/exchange-rate/exchange-rate';

const latestUrl = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR';

const FrankfurterLatest = Schema.Struct({
  date: IsoDate,
  rates: Schema.Struct({ IDR: Schema.Number.check(Schema.isGreaterThan(0)) }),
});

export const FrankfurterExchangeRateSource = Layer.succeed(ExchangeRateSource, {
  fetchLatest: () =>
    Effect.tryPromise({
      try: async () => {
        const response = await fetch(latestUrl, { headers: { accept: 'application/json' } });
        if (!response.ok) {
          throw new Error(`Frankfurter answered ${response.status}`);
        }
        const body = Schema.decodeUnknownSync(FrankfurterLatest)(await response.json());
        return { date: body.date, idrPerUsd: body.rates.IDR };
      },
      catch: (cause) => new ExchangeRateFetchFailed({ cause }),
    }),
});
