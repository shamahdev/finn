import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { TransactionId } from '../../domain/transaction/transaction';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount } from '../account/manage-accounts';
import { deleteTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import {
  addSalary,
  deleteSalary,
  editSalary,
  listSalaries,
  paySalaryEarly,
  postDueSalaries,
} from './manage-salaries';
import type { SalaryInput } from './manage-salaries';

const userId = UserId.make('user-1');

const setUp = () => {
  const repositories = makeInMemoryRepositories();
  const incomes = () =>
    repositories.transactions.map((t) => ({
      date: t.date,
      amount: t.amount,
      scheduledFor: 'posting' in t ? t.posting?.scheduledFor : undefined,
    }));
  const start = Effect.gen(function* () {
    yield* setUpNewUser(userId);
    const bca = yield* addAccount(userId, {
      look: { preset: 'bca' },
      currency: 'IDR',
      startingBalance: 0,
    });
    const salary = (overrides: Partial<SalaryInput>): SalaryInput => ({
      name: 'Acme payroll',
      accountId: bca.id,
      currency: 'IDR',
      amount: 12_500_000,
      frequency: { unit: 'month', every: 1 },
      // 25 November 2026 is a Wednesday; 25 December is a Friday; 25 April 2027 is a Sunday.
      start: '2026-11-25',
      end: null,
      moveWeekendToFriday: true,
      ...overrides,
    });
    return { salary };
  });
  return { repositories, incomes, start };
};

describe('Salaries', () => {
  it.effect('posts a Payday that falls on a Saturday on the Friday before', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      // 28 November 2026 is a Saturday.
      yield* addSalary(userId, salary({ start: '2026-11-28' }), '2026-11-20');

      yield* postDueSalaries('2026-11-26');
      expect(incomes()).toEqual([]);

      yield* postDueSalaries('2026-11-27');
      expect(incomes()).toEqual([
        { date: '2026-11-27', amount: 12_500_000, scheduledFor: '2026-11-28' },
      ]);
      expect(repositories.transactions[0]).toMatchObject({
        kind: 'income',
        categoryId: repositories.categories.find((c) => c.name === 'Salary')?.id,
      });

      yield* postDueSalaries('2026-11-28');
      expect(incomes()).toHaveLength(1);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('keeps a weekend Payday when the option is off', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      yield* addSalary(
        userId,
        salary({ start: '2026-11-28', moveWeekendToFriday: false }),
        '2026-11-20',
      );

      yield* postDueSalaries('2026-11-27');
      yield* postDueSalaries('2026-11-28');

      expect(incomes().map((i) => i.date)).toEqual(['2026-11-28']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('changes future Paydays only when edited', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      const payroll = yield* addSalary(userId, salary({}), '2026-11-25');

      yield* editSalary(
        userId,
        payroll.id,
        salary({ amount: 13_000_000, start: '2026-11-30' }),
        '2026-11-26',
      );
      yield* postDueSalaries('2027-01-31');

      expect(incomes()).toEqual([
        { date: '2026-11-25', amount: 12_500_000, scheduledFor: '2026-11-25' },
        // 30 November is skipped: the Salary already paid that month.
        { date: '2026-12-30', amount: 13_000_000, scheduledFor: '2026-12-30' },
        { date: '2027-01-29', amount: 13_000_000, scheduledFor: '2027-01-30' },
      ]);
      expect((yield* listSalaries(userId))[0]?.nextPayday).toEqual({
        scheduledFor: '2027-02-28',
        date: '2027-02-26',
      });

      yield* deleteSalary(userId, payroll.id);
      expect(incomes()).toHaveLength(3);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('pays a Salary early with another amount, in place of its Payday', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      const payroll = yield* addSalary(userId, salary({}), '2026-11-20');
      yield* postDueSalaries('2026-11-25');

      const paidAlready = yield* Effect.flip(
        paySalaryEarly(userId, payroll.id, 9_000_000, '2026-11-28'),
      );
      expect(paidAlready.message).toContain('already paid on 25 November 2026');

      yield* paySalaryEarly(userId, payroll.id, 9_000_000, '2026-12-20');
      const twice = yield* Effect.flip(paySalaryEarly(userId, payroll.id, 1_000_000, '2026-12-21'));
      expect(twice._tag).toBe('InvalidSalary');
      yield* postDueSalaries('2027-01-25');

      expect(incomes()).toEqual([
        { date: '2026-11-25', amount: 12_500_000, scheduledFor: '2026-11-25' },
        { date: '2026-12-20', amount: 9_000_000, scheduledFor: '2026-12-25' },
        { date: '2027-01-25', amount: 12_500_000, scheduledFor: '2027-01-25' },
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('does not post a month again when the Payday moves after an early payment', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      const payroll = yield* addSalary(userId, salary({ start: '2026-12-25' }), '2026-12-01');
      yield* paySalaryEarly(userId, payroll.id, 9_000_000, '2026-12-20');

      yield* editSalary(userId, payroll.id, salary({ start: '2026-12-28' }), '2026-12-21');
      yield* postDueSalaries('2026-12-31');

      expect(incomes()).toHaveLength(1);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('can pay the same month again after its Income is deleted', () => {
    const { repositories, incomes, start } = setUp();
    return Effect.gen(function* () {
      const { salary } = yield* start;
      const payroll = yield* addSalary(userId, salary({ start: '2026-12-25' }), '2026-12-01');
      yield* paySalaryEarly(userId, payroll.id, 90_000, '2026-12-20');
      yield* deleteTransaction(userId, repositories.transactions[0]?.id ?? TransactionId.make(''));
      yield* paySalaryEarly(userId, payroll.id, 9_000_000, '2026-12-21');

      expect(incomes()).toEqual([
        { date: '2026-12-21', amount: 9_000_000, scheduledFor: '2026-12-25' },
      ]);
      expect((yield* listSalaries(userId))[0]?.nextPayday?.date).toBe('2027-01-25');
    }).pipe(Effect.provide(repositories.layer));
  });
});
