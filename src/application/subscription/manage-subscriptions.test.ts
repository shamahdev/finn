import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { CategoryId } from '../../domain/category/category';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount } from '../account/manage-accounts';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  addSubscription,
  cancelSubscriptionAfterNext,
  deleteSubscription,
  editSubscription,
  listSubscriptions,
  postDueSubscriptions,
  setSubscriptionPause,
} from './manage-subscriptions';
import type { SubscriptionInput } from './manage-subscriptions';

const userId = UserId.make('user-1');

const setUp = () => {
  const repositories = makeInMemoryRepositories();
  const postings = () =>
    repositories.transactions.map((t) => ({ date: t.date, amount: t.amount, note: t.note }));
  const start = Effect.gen(function* () {
    yield* setUpNewUser(userId);
    const bills = repositories.categories.find((c) => c.name === 'Bills & Utilities');
    const bca = yield* addAccount(userId, {
      look: { preset: 'bca' },
      currency: 'IDR',
      startingBalance: 0,
    });
    const plan = (overrides: Partial<SubscriptionInput>): SubscriptionInput => ({
      name: 'Netflix',
      accountId: bca.id,
      categoryId: bills?.id ?? CategoryId.make('missing'),
      currency: 'IDR',
      basePrice: 186_000,
      tax: { kind: 'percent', basisPoints: 1100 },
      frequency: { unit: 'month', every: 1 },
      start: '2026-01-31',
      end: null,
      ...overrides,
    });
    return { bca, plan };
  });
  return { repositories, postings, start };
};

describe('Subscriptions', () => {
  it.effect('posts a monthly Subscription on the 31st on the last day of shorter months', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      yield* addSubscription(userId, plan({}), '2026-01-31');

      for (const day of ['2026-02-27', '2026-02-28', '2026-03-30', '2026-03-31', '2026-04-30']) {
        yield* postDueSubscriptions(day);
      }

      // Rp186.000 + 11% tax = Rp206.460.
      expect(postings()).toEqual(
        ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'].map((date) => ({
          date,
          amount: 206_460,
          note: 'Netflix',
        })),
      );
      expect(repositories.transactions[0]).toMatchObject({
        kind: 'expense',
        posting: { source: 'subscription', scheduledFor: '2026-01-31' },
      });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('posts once when the cron runs twice on one day', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      yield* addSubscription(userId, plan({ start: '2026-12-01' }), '2026-11-30');
      const subscription = repositories.subscriptions[0];

      yield* postDueSubscriptions('2026-12-01');
      // A second run that read the Subscription before the first one saved it.
      if (subscription) {
        repositories.subscriptions[0] = subscription;
      }
      yield* postDueSubscriptions('2026-12-01');

      expect(postings().map((p) => p.date)).toEqual(['2026-12-01']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('catches up every due date after three missed days', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      yield* addSubscription(
        userId,
        plan({
          name: 'Parking',
          start: '2026-11-26',
          basePrice: 5000,
          frequency: { unit: 'day', every: 1 },
          tax: { kind: 'fixed', amount: 0 },
        }),
        '2026-11-26',
      );

      yield* postDueSubscriptions('2026-11-30');

      expect(postings().map((p) => p.date)).toEqual([
        '2026-11-26',
        '2026-11-27',
        '2026-11-28',
        '2026-11-29',
        '2026-11-30',
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('converts a USD price at the Exchange rate in use on each due date', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      repositories.exchangeRates.push(
        { date: '2026-10-30', idrPerUsd: 16_000 },
        { date: '2026-11-27', idrPerUsd: 17_000 },
      );
      yield* addSubscription(
        userId,
        plan({
          name: 'GitHub',
          currency: 'USD',
          basePrice: 1000,
          tax: { kind: 'fixed', amount: 0 },
          start: '2026-11-01',
        }),
        '2026-11-01',
      );

      yield* postDueSubscriptions('2026-12-01');

      // US$10.00 at Rp16.000 on 1 November and Rp17.000 on 1 December.
      expect(postings().map((p) => [p.date, p.amount])).toEqual([
        ['2026-11-01', 160_000],
        ['2026-12-01', 170_000],
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('does not back-fill due dates before it was added', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      yield* addSubscription(userId, plan({ start: '2024-05-15' }), '2026-11-30');

      expect(postings()).toEqual([]);
      expect((yield* listSubscriptions(userId))[0]?.nextDue).toBe('2026-12-15');
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('applies edits to later postings and keeps posted Expenses after a delete', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      const netflix = yield* addSubscription(userId, plan({ start: '2026-11-15' }), '2026-11-15');

      yield* editSubscription(
        userId,
        netflix.id,
        plan({ start: '2026-11-15', basePrice: 200_000, tax: { kind: 'fixed', amount: 0 } }),
        '2026-11-20',
      );
      yield* postDueSubscriptions('2026-12-15');
      yield* deleteSubscription(userId, netflix.id);
      yield* postDueSubscriptions('2027-01-15');

      expect(postings().map((p) => [p.date, p.amount])).toEqual([
        ['2026-11-15', 206_460],
        ['2026-12-15', 200_000],
      ]);
      expect(repositories.transactions.every((t) => 'posting' in t && t.posting === null)).toBe(
        true,
      );
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('skips postings while paused and resumes without back-filling skipped dates', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      const netflix = yield* addSubscription(userId, plan({ start: '2026-01-15' }), '2026-01-15');

      yield* setSubscriptionPause(userId, netflix.id, '2026-03-20', '2026-01-20');
      yield* postDueSubscriptions('2026-02-15');
      yield* postDueSubscriptions('2026-03-15');
      expect(postings().map((p) => p.date)).toEqual(['2026-01-15']);
      expect((yield* listSubscriptions(userId))[0]?.nextDue).toBe('2026-04-15');

      yield* postDueSubscriptions('2026-04-15');
      expect(postings().map((p) => p.date)).toEqual(['2026-01-15', '2026-04-15']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('ends a Subscription after its next scheduled charge', () => {
    const { repositories, postings, start } = setUp();
    return Effect.gen(function* () {
      const { plan } = yield* start;
      const netflix = yield* addSubscription(userId, plan({ start: '2026-01-15' }), '2026-01-15');

      yield* cancelSubscriptionAfterNext(userId, netflix.id);
      expect((yield* listSubscriptions(userId))[0]?.end).toBe('2026-02-15');

      yield* postDueSubscriptions('2026-02-15');
      yield* postDueSubscriptions('2026-03-15');
      expect(postings().map((p) => p.date)).toEqual(['2026-01-15', '2026-02-15']);
      expect((yield* listSubscriptions(userId))[0]?.nextDue).toBeNull();
    }).pipe(Effect.provide(repositories.layer));
  });
});
