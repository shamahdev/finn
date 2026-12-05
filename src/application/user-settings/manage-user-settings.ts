import { Effect } from 'effect';

import type { Currency } from '../../domain/money/money';
import type { UserId } from '../../domain/user/user';
import { UserSettingsRepository } from './user-settings-repository';

export const getUserSettings = Effect.fn('getUserSettings')(function* (userId: UserId) {
  const settings = yield* UserSettingsRepository;
  return yield* settings.get(userId);
});

export const setDefaultCurrency = Effect.fn('setDefaultCurrency')(function* (
  userId: UserId,
  currency: Currency,
) {
  const settings = yield* UserSettingsRepository;
  const current = yield* settings.get(userId);
  yield* settings.save({ ...current, currency });
});

// Periods are derived from this day, so changing it regroups past Transactions.
export const setPeriodStartDay = Effect.fn('setPeriodStartDay')(function* (
  userId: UserId,
  periodStartDay: number,
) {
  const settings = yield* UserSettingsRepository;
  const current = yield* settings.get(userId);
  yield* settings.save({ ...current, periodStartDay });
});

export const setBudgetWarningThreshold = Effect.fn('setBudgetWarningThreshold')(function* (
  userId: UserId,
  budgetWarningThreshold: number,
) {
  const settings = yield* UserSettingsRepository;
  const current = yield* settings.get(userId);
  yield* settings.save({ ...current, budgetWarningThreshold });
});
