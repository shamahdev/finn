import { Data, Schema } from 'effect';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { IsoDate } from '../exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../money/money';
import { frequencyUnits } from '../schedule/recurrence';
import { UserId } from '../user/user';

export const SubscriptionId = Schema.String.pipe(Schema.brand('SubscriptionId'));
export type SubscriptionId = typeof SubscriptionId.Type;

export const Frequency = Schema.Struct({
  unit: Schema.Literals(frequencyUnits),
  every: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 366 })),
});

export const ScheduleName = Schema.Trim.check(
  Schema.isMinLength(1, { message: 'Enter a name.' }),
  Schema.isMaxLength(80, { message: 'Use at most 80 characters.' }),
);

// A percentage tax is in basis points: 1100 is 11%.
export const Tax = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('percent'),
    basisPoints: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100_000 })),
  }),
  Schema.Struct({
    kind: Schema.Literal('fixed'),
    amount: MinorUnits.check(Schema.isGreaterThanOrEqualTo(0)),
  }),
]);
export type Tax = typeof Tax.Type;

export const INDEFINITE_PAUSE_DATE = '9999-12-31';

export const Subscription = Schema.Struct({
  id: SubscriptionId,
  userId: UserId,
  name: Schema.String,
  accountId: AccountId,
  categoryId: CategoryId,
  currency: Currency,
  basePrice: MinorUnits,
  tax: Tax,
  frequency: Frequency,
  start: IsoDate,
  end: Schema.NullOr(IsoDate),
  pausedUntil: Schema.NullOr(IsoDate),
  // The last date already posted, or the day before the first due date.
  postedThrough: IsoDate,
});
export type Subscription = typeof Subscription.Type;
export type NewSubscription = Omit<Subscription, 'id'>;

export const isIndefinitelyPaused = (subscription: { readonly pausedUntil: string | null }) =>
  subscription.pausedUntil === INDEFINITE_PAUSE_DATE;

export const isSubscriptionPaused = (
  subscription: { readonly pausedUntil: string | null },
  today: string,
) => subscription.pausedUntil !== null && subscription.pausedUntil >= today;

// The price of one posting, in the Subscription's currency.
export const subscriptionCharge = (subscription: { basePrice: number; tax: Tax }) =>
  subscription.basePrice +
  (subscription.tax.kind === 'fixed'
    ? subscription.tax.amount
    : Math.round((subscription.basePrice * subscription.tax.basisPoints) / 10_000));

export class InvalidSubscription extends Data.TaggedError('InvalidSubscription')<{
  readonly reason: string;
}> {
  override get message() {
    return this.reason;
  }
}

export class SubscriptionNotFound extends Data.TaggedError('SubscriptionNotFound') {
  override get message() {
    return 'That Subscription no longer exists.';
  }
}
