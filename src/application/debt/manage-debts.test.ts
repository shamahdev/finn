import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { InstallmentId } from '../../domain/debt/debt';
import { TransactionId } from '../../domain/transaction/transaction';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../../infrastructure/repositories/in-memory';
import { addAccount, listAccounts } from '../account/manage-accounts';
import { addSalary } from '../salary/manage-salaries';
import { deleteTransaction } from '../transaction/manage-transactions';
import { setUpNewUser } from '../user/set-up-new-user';
import { addDebt, debtsView, deleteDebt, netWorth, payInstallment } from './manage-debts';
import type { DebtInput } from './manage-debts';

const userId = UserId.make('user-1');

const debt = (overrides: Partial<DebtInput>): DebtInput => ({
  lender: { preset: 'shopeepay' },
  label: null,
  currency: 'IDR',
  amount: 1_088_500,
  start: '2027-01-20',
  repayment: { kind: 'monthly', tenor: 3, dueDay: 5 },
  disbursement: null,
  ...overrides,
});

const setUp = () => {
  const repositories = makeInMemoryRepositories();
  const start = Effect.gen(function* () {
    yield* setUpNewUser(userId);
    const bca = yield* addAccount(userId, {
      look: { preset: 'bca' },
      currency: 'IDR',
      startingBalance: 10_000_000,
    });
    return { bca, debt };
  });
  return { repositories, start };
};

describe('Debts', () => {
  it.effect('puts an Installment due on 5 March under the 25 February Payday', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca, debt } = yield* start;
      yield* addSalary(
        userId,
        {
          name: 'Payroll',
          accountId: bca.id,
          currency: 'IDR',
          amount: 10_000_000,
          frequency: { unit: 'month', every: 1 },
          start: '2027-01-25',
          end: null,
          moveWeekendToFriday: true,
        },
        '2027-01-01',
      );
      yield* addDebt(userId, debt({}));

      const view = yield* debtsView(userId, '2027-01-20');

      expect(view.groupedBy).toBe('payday');
      expect(view.groups.map((g) => [g.key, g.items.map((i) => i.dueDate)])).toEqual([
        ['2027-01-25', ['2027-02-05']],
        ['2027-02-25', ['2027-03-05']],
        ['2027-03-25', ['2027-04-05']],
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('groups Installments by Period when there is no Salary', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { debt } = yield* start;
      yield* addDebt(userId, debt({}));

      const view = yield* debtsView(userId, '2027-01-20');

      expect(view.groupedBy).toBe('period');
      expect(view.groups.map((g) => g.key)).toEqual(['2027-02', '2027-03', '2027-04']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('returns the Remaining debt to its earlier value when the payment is deleted', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca, debt } = yield* start;
      const created = yield* addDebt(userId, debt({}));
      const remaining = () =>
        Effect.map(debtsView(userId, '2027-02-01'), (v) => v.debts[0]?.remaining);
      expect(yield* remaining()).toBe(3_265_500);

      yield* payInstallment(userId, {
        installmentId: created.installments[0]?.id ?? InstallmentId.make(''),
        accountId: bca.id,
        date: '2027-02-05',
      });
      expect(yield* remaining()).toBe(2_177_000);
      const payment = repositories.transactions.find((t) => t.note.startsWith('ShopeePay'));
      expect(payment).toMatchObject({ kind: 'expense', amount: 1_088_500 });

      yield* deleteTransaction(userId, payment?.id ?? TransactionId.make(''));
      expect(yield* remaining()).toBe(3_265_500);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('records the disbursement as an Income, and counts the Debt in Net worth', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca, debt } = yield* start;
      repositories.exchangeRates.push({ date: '2027-01-15', idrPerUsd: 16_000 });
      yield* addAccount(userId, {
        look: { name: 'Dollars', icon: 'wallet', color: '#2563eb' },
        currency: 'USD',
        startingBalance: 10_000,
      });

      yield* addDebt(userId, debt({ disbursement: { accountId: bca.id, amount: 2_970_000 } }));

      expect((yield* listAccounts(userId)).find((a) => a.id === bca.id)?.balance).toBe(12_970_000);
      // BCA 12.970.000 + US$100 × 16.000 − Remaining debt 3.265.500.
      expect(yield* netWorth(userId)).toBe(12_970_000 + 1_600_000 - 3_265_500);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('deletes a Debt but keeps its payment, and only for its own User', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca, debt } = yield* start;
      const created = yield* addDebt(userId, debt({}));
      yield* payInstallment(userId, {
        installmentId: created.installments[0]?.id ?? InstallmentId.make(''),
        accountId: bca.id,
        date: '2027-02-05',
      });

      const refused = yield* Effect.flip(deleteDebt(UserId.make('user-2'), created.id));
      expect(refused._tag).toBe('DebtNotFound');
      expect((yield* debtsView(userId, '2027-02-06')).debts).toHaveLength(1);

      yield* deleteDebt(userId, created.id);
      expect((yield* debtsView(userId, '2027-02-06')).debts).toEqual([]);
      expect(repositories.transactions.some((t) => t.note.startsWith('ShopeePay'))).toBe(true);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('repays a one-time Debt on its due date, and names it by its label', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca, debt } = yield* start;
      const oneTime = (dueDate: string) =>
        debt({
          lender: { preset: 'other' },
          label: ' Bike from Mum ',
          amount: 750_000,
          repayment: { kind: 'one-time', dueDate },
        });
      const refused = yield* Effect.flip(addDebt(userId, oneTime('2027-01-19')));
      expect(refused._tag).toBe('InvalidDebt');

      const created = yield* addDebt(userId, oneTime('2027-03-31'));
      expect(created).toMatchObject({ name: 'Others', label: 'Bike from Mum', tenor: 1 });
      expect(created.installments.map((i) => [i.dueDate, i.amount])).toEqual([
        ['2027-03-31', 750_000],
      ]);

      yield* payInstallment(userId, {
        installmentId: created.installments[0]?.id ?? InstallmentId.make(''),
        accountId: bca.id,
        date: '2027-03-30',
      });
      expect(repositories.transactions.map((t) => t.note)).toEqual([
        'Bike from Mum (Others) repayment',
      ]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('refuses a Lender that Finn does not list', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { debt } = yield* start;
      for (const preset of ['homecredit', 'cash', 'custom']) {
        const refused = yield* Effect.flip(addDebt(userId, debt({ lender: { preset } })));
        expect(refused.message).toBe('Choose a Lender.');
      }
    }).pipe(Effect.provide(repositories.layer));
  });
});
