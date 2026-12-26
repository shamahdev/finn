import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import type { CategoryId } from '../../domain/category/category';
import type { Currency } from '../../domain/money/amounts';
import { convertAmount } from '../../domain/money/amounts';
import { addDays, nextOccurrence, occurrencesBetween } from '../../domain/schedule/recurrence';
import type { Frequency } from '../../domain/schedule/recurrence';
import {
  InvalidSubscription,
  SubscriptionNotFound,
  isIndefinitelyPaused,
  subscriptionCharge,
} from '../../domain/subscription/subscription';
import type { Subscription, SubscriptionId, Tax } from '../../domain/subscription/subscription';
import type { UserId } from '../../domain/user/user';
import { AccountRepository } from '../account/account-repository';
import { findOwnedAccount } from '../account/manage-accounts';
import { CategoryRepository } from '../category/category-repository';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { TransactionRepository } from '../transaction/transaction-repository';
import { SubscriptionRepository } from './subscription-repository';

export type SubscriptionInput = {
  readonly name: string;
  readonly accountId: AccountId;
  readonly categoryId: CategoryId;
  readonly currency: Currency;
  readonly basePrice: number;
  readonly tax: Tax;
  readonly frequency: Frequency;
  readonly start: string;
  readonly end: string | null;
};

const invalid = (reason: string) => Effect.fail(new InvalidSubscription({ reason }));

const findOwned = Effect.fn('findOwnedSubscription')(function* (
  userId: UserId,
  id: SubscriptionId,
) {
  const subscriptions = yield* SubscriptionRepository;
  const found = yield* subscriptions.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new SubscriptionNotFound()),
    onSome: Effect.succeed,
  });
});

const validate = Effect.fn('validateSubscription')(function* (
  userId: UserId,
  input: SubscriptionInput,
) {
  const categories = yield* CategoryRepository;
  const account = yield* findOwnedAccount(userId, input.accountId);
  if (account.archived) {
    return yield* invalid(`${account.name} is archived. Restore it or choose another Account.`);
  }
  const category = yield* categories.find(userId, input.categoryId);
  if (Option.isNone(category) || category.value.kind !== 'expense') {
    return yield* invalid('Choose an expense Category.');
  }
  if (input.basePrice <= 0) {
    return yield* invalid('Enter a price above zero.');
  }
  if (input.end !== null && input.end < input.start) {
    return yield* invalid('The end date cannot be before the first due date.');
  }
});

const effectivePostedThrough = (subscription: Subscription) =>
  subscription.pausedUntil !== null && subscription.pausedUntil > subscription.postedThrough
    ? subscription.pausedUntil
    : subscription.postedThrough;

const nextDueOf = (subscription: Subscription) =>
  isIndefinitelyPaused(subscription)
    ? null
    : nextOccurrence(subscription, effectivePostedThrough(subscription));

// Posts an Expense for each due date after `postedThrough`, up to `today`.
// A USD price posted to an IDR Account (or the other way) uses the Exchange
// rate in use on the due date; without one, posting stops there and the
// next run tries again.
const postDue = Effect.fn('postDueSubscription')(function* (
  subscription: Subscription,
  today: string,
) {
  const accounts = yield* AccountRepository;
  const rates = yield* ExchangeRateRepository;
  const transactions = yield* TransactionRepository;
  const subscriptions = yield* SubscriptionRepository;

  if (subscription.pausedUntil !== null && subscription.pausedUntil >= today) {
    return;
  }
  const account = yield* accounts.find(subscription.userId, subscription.accountId);
  if (Option.isNone(account)) {
    return;
  }
  let postedThrough = effectivePostedThrough(subscription);
  for (const due of occurrencesBetween(subscription, addDays(postedThrough, 1), today)) {
    const charge = subscriptionCharge(subscription);
    let amount = charge;
    if (subscription.currency !== account.value.currency) {
      const rate = yield* rates.onOrBefore(due);
      if (Option.isNone(rate)) {
        yield* Effect.logError(`No Exchange rate on ${due} to post ${subscription.name}.`);
        break;
      }
      amount = convertAmount(charge, subscription.currency, account.value.currency, rate.value);
    }
    yield* transactions.addPosting({
      kind: 'expense',
      userId: subscription.userId,
      date: due,
      note: subscription.name,
      accountId: subscription.accountId,
      amount,
      categoryId: subscription.categoryId,
      transferId: null,
      generated: true,
      posting: { source: 'subscription', sourceId: subscription.id, scheduledFor: due },
    });
    postedThrough = due;
  }
  const clearedPause = subscription.pausedUntil !== null && today > subscription.pausedUntil;
  if (postedThrough !== subscription.postedThrough || clearedPause) {
    yield* subscriptions.update({
      ...subscription,
      pausedUntil: clearedPause ? null : subscription.pausedUntil,
      postedThrough,
    });
  }
});

const CRON_CONCURRENCY = 4;

// Run by the daily Cron Trigger for every User with bounded concurrency and per-item isolation.
export const postDueSubscriptions = Effect.fn('postDueSubscriptions')(function* (today: string) {
  const subscriptions = yield* SubscriptionRepository;
  const due = yield* subscriptions.listDue(today);
  yield* Effect.forEach(
    due,
    (subscription) =>
      postDue(subscription, today).pipe(
        Effect.catchCause((cause) =>
          Effect.logError(`Failed posting subscription ${subscription.id}: ${String(cause)}`),
        ),
      ),
    { concurrency: CRON_CONCURRENCY },
  );
});

export const listSubscriptions = Effect.fn('listSubscriptions')(function* (userId: UserId) {
  const subscriptions = yield* SubscriptionRepository;
  return (yield* subscriptions.listFor(userId)).map((subscription) => ({
    ...subscription,
    charge: subscriptionCharge(subscription),
    nextDue: nextDueOf(subscription),
  }));
});

// A new Subscription posts from today onwards: earlier due dates are not
// back-filled, so adding a years-old plan does not record years of Expenses.
export const addSubscription = Effect.fn('addSubscription')(function* (
  userId: UserId,
  input: SubscriptionInput,
  today: string,
) {
  const subscriptions = yield* SubscriptionRepository;
  yield* validate(userId, input);
  const dayBeforeStart = addDays(input.start, -1);
  const yesterday = addDays(today, -1);
  const subscription = yield* subscriptions.add({
    ...input,
    userId,
    pausedUntil: null,
    postedThrough: dayBeforeStart > yesterday ? dayBeforeStart : yesterday,
  });
  yield* postDue(subscription, today);
  return subscription;
});

// Changes later postings only. Expenses already posted keep their amounts.
export const editSubscription = Effect.fn('editSubscription')(function* (
  userId: UserId,
  id: SubscriptionId,
  input: SubscriptionInput,
  today: string,
) {
  const subscriptions = yield* SubscriptionRepository;
  const existing = yield* findOwned(userId, id);
  yield* validate(userId, input);
  const updated = { ...existing, ...input };
  yield* subscriptions.update(updated);
  yield* postDue(updated, today);
});

// The Expenses it already posted stay, without the link.
export const deleteSubscription = Effect.fn('deleteSubscription')(function* (
  userId: UserId,
  id: SubscriptionId,
) {
  const subscriptions = yield* SubscriptionRepository;
  yield* subscriptions.remove(yield* findOwned(userId, id));
});

// Pauses postings through `until`, or resumes when `until` is null.
// Resuming advances `postedThrough` to yesterday so skipped dates are not back-filled.
export const setSubscriptionPause = Effect.fn('setSubscriptionPause')(function* (
  userId: UserId,
  id: SubscriptionId,
  until: string | null,
  today: string,
) {
  const subscriptions = yield* SubscriptionRepository;
  const existing = yield* findOwned(userId, id);
  if (until !== null && until < today) {
    return yield* invalid('Choose a pause date on or after today.');
  }
  const yesterday = addDays(today, -1);
  const postedThrough =
    until === null && yesterday > existing.postedThrough ? yesterday : existing.postedThrough;
  const updated: Subscription = {
    ...existing,
    pausedUntil: until,
    postedThrough,
  };
  yield* subscriptions.update(updated);
  if (until === null) {
    yield* postDue(updated, today);
  }
});

// Sets `end` to the next scheduled due date so one final charge posts and the schedule stops.
export const cancelSubscriptionAfterNext = Effect.fn('cancelSubscriptionAfterNext')(function* (
  userId: UserId,
  id: SubscriptionId,
) {
  const subscriptions = yield* SubscriptionRepository;
  const existing = yield* findOwned(userId, id);
  const nextDue = nextDueOf(existing);
  if (nextDue === null) {
    return yield* invalid('This Subscription has no upcoming due date to end on.');
  }
  yield* subscriptions.update({ ...existing, end: nextDue });
});
