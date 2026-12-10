import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { listAccounts } from '../../application/account/manage-accounts';
import { listCategories } from '../../application/category/manage-categories';
import {
  addSubscription,
  cancelSubscriptionAfterNext,
  deleteSubscription,
  editSubscription,
  listSubscriptions,
  setSubscriptionPause,
} from '../../application/subscription/manage-subscriptions';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../../domain/money/money';
import { todayIn } from '../../domain/period/period';
import {
  Frequency,
  ScheduleName,
  SubscriptionId,
  Tax,
} from '../../domain/subscription/subscription';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const timeZone = 'Asia/Jakarta';

const SubscriptionInput = Schema.Struct({
  name: ScheduleName,
  accountId: AccountId,
  categoryId: CategoryId,
  currency: Currency,
  basePrice: MinorUnits,
  tax: Tax,
  frequency: Frequency,
  start: IsoDate,
  end: Schema.NullOr(IsoDate),
});
const EditInput = Schema.Struct({ id: SubscriptionId, input: SubscriptionInput });
const IdInput = Schema.Struct({ id: SubscriptionId });
const PauseInput = Schema.Struct({ id: SubscriptionId, until: Schema.NullOr(IsoDate) });

export const getSubscriptionsPage = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const page = await runQuery(
    Effect.all(
      {
        subscriptions: listSubscriptions(userId),
        accounts: listAccounts(userId),
        categories: listCategories(userId),
      },
      { concurrency: 'unbounded' },
    ),
  );
  return { ...page, today: todayIn(timeZone) };
});

export const createSubscription = createServerFn({ method: 'POST' })
  .validator((input: typeof SubscriptionInput.Encoded) =>
    Schema.decodeUnknownSync(SubscriptionInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addSubscription(userId, data, todayIn(timeZone)).pipe(Effect.as(undefined)));
  });

export const updateSubscription = createServerFn({ method: 'POST' })
  .validator((input: typeof EditInput.Encoded) => Schema.decodeUnknownSync(EditInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(editSubscription(userId, data.id, data.input, todayIn(timeZone)));
  });

export const removeSubscription = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteSubscription(userId, data.id));
  });

export const pauseSubscription = createServerFn({ method: 'POST' })
  .validator((input: typeof PauseInput.Encoded) => Schema.decodeUnknownSync(PauseInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setSubscriptionPause(userId, data.id, data.until, todayIn(timeZone)));
  });

export const endSubscriptionAfterNext = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(cancelSubscriptionAfterNext(userId, data.id));
  });
