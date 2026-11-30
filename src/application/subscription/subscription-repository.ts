import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { CategoryId } from '../../domain/category/category';
import type {
  NewSubscription,
  Subscription,
  SubscriptionId,
} from '../../domain/subscription/subscription';
import type { UserId } from '../../domain/user/user';

export class SubscriptionRepository extends Context.Service<
  SubscriptionRepository,
  {
    readonly add: (subscription: NewSubscription) => Effect.Effect<Subscription>;
    readonly update: (subscription: Subscription) => Effect.Effect<void>;
    readonly remove: (subscription: Subscription) => Effect.Effect<void>;
    readonly find: (
      userId: UserId,
      id: SubscriptionId,
    ) => Effect.Effect<Option.Option<Subscription>>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Subscription>>;
    // Every User's Subscriptions that may still have due dates on or before `today`.
    readonly listDue: (today: string) => Effect.Effect<ReadonlyArray<Subscription>>;
    readonly countInCategory: (categoryId: CategoryId) => Effect.Effect<number>;
    readonly moveToCategory: (from: CategoryId, to: CategoryId) => Effect.Effect<void>;
  }
>()('SubscriptionRepository') {}
