import { env } from 'cloudflare:workers';
import { Effect, Layer } from 'effect';

import { refreshExchangeRate } from '../../application/exchange-rate/exchange-rates';
import { createDb } from '../db/database';
import { FrankfurterExchangeRateSource } from '../exchange-rate/frankfurter';
import { DrizzleRepositories } from '../repositories/drizzle';

// The daily Cron Trigger (ADR 0004).
export const runDailyJobs = () =>
  Effect.runPromise(
    refreshExchangeRate().pipe(
      Effect.provide(
        Layer.mergeAll(
          DrizzleRepositories(createDb(env.HYPERDRIVE.connectionString)),
          FrankfurterExchangeRateSource,
        ),
      ),
    ),
  );
