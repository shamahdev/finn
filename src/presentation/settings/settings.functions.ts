import { createServerFn } from '@tanstack/solid-start';
import { Schema } from 'effect';

import {
  getUserSettings,
  setDefaultCurrency,
} from '../../application/user-settings/manage-user-settings';
import { Currency } from '../../domain/money/money';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const CurrencyInput = Schema.Struct({ currency: Currency });

export const getSettings = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId();
  const { currency, periodStartDay } = await runQuery(getUserSettings(userId));
  return { currency, periodStartDay };
});

export const updateDefaultCurrency = createServerFn({ method: 'POST' })
  .validator((input: typeof CurrencyInput.Encoded) =>
    Schema.decodeUnknownSync(CurrencyInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setDefaultCurrency(userId, data.currency));
  });
