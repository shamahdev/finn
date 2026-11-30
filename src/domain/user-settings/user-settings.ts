import { Schema } from 'effect';

import { Currency } from '../money/money';
import { UserId } from '../user/user';

export const PeriodStartDay = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 31 }));

export const UserSettings = Schema.Struct({
  userId: UserId,
  currency: Currency,
  periodStartDay: PeriodStartDay,
});
export type UserSettings = typeof UserSettings.Type;

export const defaultUserSettings = (userId: UserId): UserSettings => ({
  userId,
  currency: 'IDR',
  periodStartDay: 1,
});
