import { env } from 'cloudflare:workers';
import { Effect, Layer } from 'effect';

import { refreshExchangeRate } from '../../application/exchange-rate/exchange-rates';
import { postDueSalaries } from '../../application/salary/manage-salaries';
import { postDueSubscriptions } from '../../application/subscription/manage-subscriptions';
import { todayIn } from '../../domain/period/period';
import { createDb } from '../db/database';
import { FrankfurterExchangeRateSource } from '../exchange-rate/frankfurter';
import { DrizzleRepositories } from '../repositories/drizzle';

// The daily Cron Trigger (ADR 0004). The rate refresh runs first, so the
// day's postings can use it.
export const runDailyJobs = () =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* refreshExchangeRate();
      const today = todayIn('Asia/Jakarta');
      yield* postDueSubscriptions(today);
      yield* postDueSalaries(today);
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          DrizzleRepositories(createDb(env.HYPERDRIVE.connectionString)),
          FrankfurterExchangeRateSource,
        ),
      ),
    ),
  );
