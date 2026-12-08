import { createServerFn } from '@tanstack/solid-start';
import { env } from 'cloudflare:workers';
import { Effect, Option, Schema } from 'effect';

import {
  ensureExchangeRate,
  latestExchangeRate,
} from '../../application/exchange-rate/exchange-rates';
import {
  getUserSettings,
  setBudgetWarningThreshold,
  setDefaultCurrency,
  setPeriodStartDay,
} from '../../application/user-settings/manage-user-settings';
import { Currency } from '../../domain/money/money';
import { BudgetWarningThreshold, PeriodStartDay } from '../../domain/user-settings/user-settings';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const CurrencyInput = Schema.Struct({ currency: Currency });
const StartDayInput = Schema.Struct({ periodStartDay: PeriodStartDay });
const WarningThresholdInput = Schema.Struct({ budgetWarningThreshold: BudgetWarningThreshold });

export const getSettings = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const { settings, rate } = await runQuery(
    ensureExchangeRate().pipe(
      Effect.andThen(() =>
        Effect.all({ settings: getUserSettings(userId), rate: latestExchangeRate() }),
      ),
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
