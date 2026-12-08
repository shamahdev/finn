import { env } from 'cloudflare:workers';
import { Effect, Layer, Result } from 'effect';

import { createDb } from '../../infrastructure/db/database';
import { FrankfurterExchangeRateSource } from '../../infrastructure/exchange-rate/frankfurter';
import { DrizzleRepositories } from '../../infrastructure/repositories/drizzle';

export type ActionResult<A = undefined> =
  | { ok: true; value: A }
  | { ok: false; code: string; message: string };

const appLayer = (db: ReturnType<typeof createDb>) =>
  Layer.merge(DrizzleRepositories(db), FrankfurterExchangeRateSource);

export type AppServices = Layer.Success<ReturnType<typeof appLayer>>;

// Runs a use case against D1. A failed use case returns its error's tag and
// message, so the View can react to it.
export const runUseCase = async <A, E extends { readonly _tag: string; readonly message: string }>(
  useCase: Effect.Effect<A, E, AppServices>,
): Promise<ActionResult<A>> => {
  const db = createDb(env.DB);
  const result = await Effect.runPromise(Effect.result(useCase.pipe(Effect.provide(appLayer(db)))));
  if (Result.isSuccess(result)) {
    return { ok: true, value: result.success };
  }
  return { ok: false, code: result.failure._tag, message: result.failure.message };
};

// For loaders: a failure becomes an error for the route's error boundary.
export const runQuery = async <A, E extends { readonly _tag: string; readonly message: string }>(
  useCase: Effect.Effect<A, E, AppServices>,
): Promise<A> => {
  const result = await runUseCase(useCase);
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.value;
};
