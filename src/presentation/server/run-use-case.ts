import { env } from 'cloudflare:workers';
import { Effect, Result } from 'effect';
import type { Layer } from 'effect';

import { createDb } from '../../infrastructure/db/database';
import { DrizzleRepositories } from '../../infrastructure/repositories/drizzle';

export type ActionResult<A = undefined> =
  | { ok: true; value: A }
  | { ok: false; code: string; message: string };

export type AppServices = Layer.Success<ReturnType<typeof DrizzleRepositories>>;

// Runs a use case in one database transaction. A failed use case rolls back
// and returns its error's tag and message, so the View can react to it.
export const runUseCase = async <A, E extends { readonly _tag: string; readonly message: string }>(
  useCase: Effect.Effect<A, E, AppServices>,
): Promise<ActionResult<A>> => {
  const db = createDb(env.HYPERDRIVE.connectionString);
  let failure: { code: string; message: string } | undefined;
  try {
    const value = await db.transaction(async (tx) => {
      const result = await Effect.runPromise(
        Effect.result(useCase.pipe(Effect.provide(DrizzleRepositories(tx)))),
      );
      if (Result.isSuccess(result)) {
        return result.success;
      }
      failure = { code: result.failure._tag, message: result.failure.message };
      return tx.rollback();
    });
    return { ok: true, value };
  } catch (error) {
    if (failure) {
      return { ok: false, ...failure };
    }
    throw error;
  }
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
