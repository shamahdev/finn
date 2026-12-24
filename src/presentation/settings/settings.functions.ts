import { createServerFn } from '@tanstack/solid-start';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { env } from 'cloudflare:workers';
import { Effect, Option, Schema } from 'effect';

import { listCategories } from '../../application/category/manage-categories';
import { latestExchangeRate } from '../../application/exchange-rate/exchange-rates';
import { resetUserData } from '../../application/user/reset-user-data';
import {
  getUserSettings,
  setBudgetWarningThreshold,
  setDefaultCurrency,
  setPeriodStartDay,
} from '../../application/user-settings/manage-user-settings';
import { Currency } from '../../domain/money/money';
import { BudgetWarningThreshold, PeriodStartDay } from '../../domain/user-settings/user-settings';
import { createAuth } from '../../infrastructure/auth/auth';
import { requireSessionUserId, requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const CurrencyInput = Schema.Struct({ currency: Currency });
const StartDayInput = Schema.Struct({ periodStartDay: PeriodStartDay });
const WarningThresholdInput = Schema.Struct({ budgetWarningThreshold: BudgetWarningThreshold });

const ListedKey = Schema.Struct({
  id: Schema.String,
  name: Schema.NullishOr(Schema.String),
  start: Schema.NullishOr(Schema.String),
  permissions: Schema.NullishOr(Schema.Record(Schema.String, Schema.Array(Schema.String))),
  expiresAt: Schema.Unknown,
  lastRequest: Schema.Unknown,
  createdAt: Schema.Unknown,
});

const ListedPasskey = Schema.Struct({
  id: Schema.String,
  name: Schema.NullishOr(Schema.String),
  createdAt: Schema.Unknown,
});

const isoOrNull = (value: unknown) =>
  value === null || value === undefined ? null : new Date(String(value)).toISOString();

export const getSettings = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const { settings, rate } = await runQuery(
    Effect.all(
      { settings: getUserSettings(userId), rate: latestExchangeRate() },
      { concurrency: 'unbounded' },
    ),
  );
  return {
    currency: settings.currency,
    periodStartDay: settings.periodStartDay,
    budgetWarningThreshold: settings.budgetWarningThreshold,
    exchangeRate: Option.getOrNull(rate),
    mcpUrl: `${new URL(env.BETTER_AUTH_URL).origin}/mcp`,
  };
});

export const getAccountPage = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireSessionUserId();
  const headers = getRequestHeaders();
  const auth = createAuth();

  const [dbData, rawKeysResult, rawPasskeys] = await Promise.all([
    runQuery(
      Effect.all(
        {
          settings: getUserSettings(userId),
          rate: latestExchangeRate(),
          categories: listCategories(userId),
        },
        { concurrency: 'unbounded' },
      ),
    ),
    auth.api.listApiKeys({ headers }),
    auth.api.listPasskeys({ headers }),
  ]);

  const rawKeys: ReadonlyArray<unknown> = Array.isArray(rawKeysResult)
    ? rawKeysResult
    : rawKeysResult.apiKeys;

  return {
    settings: {
      currency: dbData.settings.currency,
      periodStartDay: dbData.settings.periodStartDay,
      budgetWarningThreshold: dbData.settings.budgetWarningThreshold,
      exchangeRate: Option.getOrNull(dbData.rate),
      mcpUrl: `${new URL(env.BETTER_AUTH_URL).origin}/mcp`,
    },
    categories: dbData.categories,
    keys: rawKeys.map((raw) => {
      const key = Schema.decodeUnknownSync(ListedKey)(raw);
      return {
        id: key.id,
        name: key.name ?? 'Unnamed key',
        start: key.start ?? '',
        permission: key.permissions?.finn?.includes('write') ? 'read-write' : 'read',
        expiresAt: isoOrNull(key.expiresAt),
        lastRequest: isoOrNull(key.lastRequest),
        createdAt: isoOrNull(key.createdAt) ?? '',
      };
    }),
    passkeys: (rawPasskeys as ReadonlyArray<unknown>).map((raw) => {
      const passkey = Schema.decodeUnknownSync(ListedPasskey)(raw);
      return {
        id: passkey.id,
        name: passkey.name ?? 'Passkey',
        createdAt: isoOrNull(passkey.createdAt),
      };
    }),
  };
});

// Session only: a Personal key resets through MCP's reset_data, which asks for
// confirmation first.
export const resetData = createServerFn({ method: 'POST' }).handler(async () => {
  const userId = await requireSessionUserId();
  return runUseCase(resetUserData(userId));
});

export const updateDefaultCurrency = createServerFn({ method: 'POST' })
  .validator((input: typeof CurrencyInput.Encoded) =>
    Schema.decodeUnknownSync(CurrencyInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setDefaultCurrency(userId, data.currency));
  });

export const updatePeriodStartDay = createServerFn({ method: 'POST' })
  .validator((input: typeof StartDayInput.Encoded) =>
    Schema.decodeUnknownSync(StartDayInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setPeriodStartDay(userId, data.periodStartDay));
  });

export const updateBudgetWarningThreshold = createServerFn({ method: 'POST' })
  .validator((input: typeof WarningThresholdInput.Encoded) =>
    Schema.decodeUnknownSync(WarningThresholdInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setBudgetWarningThreshold(userId, data.budgetWarningThreshold));
  });
