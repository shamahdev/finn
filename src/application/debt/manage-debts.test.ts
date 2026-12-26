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
import { addDebt, debtsView, deleteDebt, editDebt, netWorth, payInstallment } from './manage-debts';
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

const card = (minimumPercent: number | null) =>
  debt({
    lender: { preset: 'bca' },
    label: 'Credit card',
    amount: 1_000_000,
    start: '2026-12-20',
    repayment: { kind: 'one-time', dueDate: '2027-01-05', minimumPercent },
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
          repayment: { kind: 'one-time', dueDate, minimumPercent: null },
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

  it.effect('moves the rest of a credit card to the next month once its minimum is paid', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca } = yield* start;
      yield* addDebt(userId, card(10));
      const pay = (amount: number, date: string) =>
        Effect.gen(function* () {
          const next = (yield* debtsView(userId, date)).groups[0]?.items[0];
          yield* payInstallment(userId, {
            installmentId: next?.id ?? InstallmentId.make(''),
            accountId: bca.id,
            date,
            amount,
          });
        });
      const left = Effect.map(debtsView(userId, '2027-01-01'), (view) =>
        view.groups.flatMap((g) => g.items.map((i) => [i.dueDate, i.amount, i.minimum])),
      );
      expect(yield* left).toEqual([['2027-01-05', 1_000_000, 100_000]]);

      yield* pay(60_000, '2027-01-02');
      expect(yield* left).toEqual([['2027-01-05', 940_000, 40_000]]);
      yield* pay(40_000, '2027-01-04');
      expect(yield* left).toEqual([['2027-02-05', 900_000, 90_000]]);

      // Deleting a part payment puts it back on the statement it paid.
      const last = repositories.transactions.find((t) => t.date === '2027-01-04');
      yield* deleteTransaction(userId, last?.id ?? TransactionId.make(''));
      expect(yield* left).toEqual([['2027-01-05', 940_000, 40_000]]);

      expect((yield* Effect.flip(pay(940_001, '2027-01-04')))._tag).toBe('InvalidDebt');
      yield* pay(940_000, '2027-01-04');
      expect(yield* left).toEqual([]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('keeps the rest on its due date without a minimum, and joins undone parts', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca } = yield* start;
      const created = yield* addDebt(userId, card(null));
      yield* payInstallment(userId, {
        installmentId: created.installments[0]?.id ?? InstallmentId.make(''),
        accountId: bca.id,
        date: '2027-01-02',
        amount: 300_000,
      });
      const parts = Effect.map(debtsView(userId, '2027-01-01'), (view) =>
        view.debts[0]?.installments.map((i) => [i.dueDate, i.amount, i.paidBy !== null]),
      );
      expect(yield* parts).toEqual([
        ['2027-01-05', 300_000, true],
        ['2027-01-05', 700_000, false],
      ]);

      const payment = repositories.transactions[0]?.id ?? TransactionId.make('');
      yield* deleteTransaction(userId, payment);
      expect(yield* parts).toEqual([['2027-01-05', 1_000_000, false]]);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('takes a paid-off card’s next statement as an edit', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca } = yield* start;
      const created = yield* addDebt(userId, card(5));
      yield* payInstallment(userId, {
        installmentId: created.installments[0]?.id ?? InstallmentId.make(''),
        accountId: bca.id,
        date: '2027-01-05',
      });
      yield* editDebt(userId, created.id, {
        ...card(5),
        amount: 400_000,
        repayment: { kind: 'one-time', dueDate: '2027-02-05', minimumPercent: 5 },
      });

      const view = yield* debtsView(userId, '2027-01-10');
      expect(view.debts[0]).toMatchObject({ remaining: 400_000, total: 1_400_000 });
      expect(view.groups[0]?.items[0]).toMatchObject({ dueDate: '2027-02-05', minimum: 20_000 });
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('edits what is left of a monthly Debt and keeps what is paid', () => {
    const { repositories, start } = setUp();
    return Effect.gen(function* () {
      const { bca } = yield* start;
      const created = yield* addDebt(userId, debt({}));
      const first = created.installments[0]?.id ?? InstallmentId.make('');
      const paying = { installmentId: first, accountId: bca.id, date: '2027-02-05' };
      const partial = yield* Effect.flip(payInstallment(userId, { ...paying, amount: 1000 }));
      expect(partial.message).toBe('Pay a monthly Installment in full.');
      yield* payInstallment(userId, paying);

      yield* editDebt(userId, created.id, {
        ...debt({}),
        label: 'Phone',
        amount: 900_000,
        repayment: { kind: 'monthly', tenor: 4, dueDay: 10 },
      });
      const edited = (yield* debtsView(userId, '2027-02-06')).debts[0];
      expect(edited).toMatchObject({ label: 'Phone', tenor: 4 });
      expect(edited?.installments.map((i) => [i.number, i.dueDate, i.amount])).toEqual([
        [1, '2027-02-05', 1_088_500],
        [2, '2027-03-10', 900_000],
        [3, '2027-04-10', 900_000],
        [4, '2027-05-10', 900_000],
      ]);

      for (const change of [{ currency: 'USD' as const }, { repayment: card(null).repayment }]) {
        const input = { ...debt({}), start: '2026-12-20', ...change };
        const refused = yield* Effect.flip(editDebt(userId, created.id, input));
        expect(refused.message).toContain('A Debt with payments cannot');
      }
      const stranger = editDebt(UserId.make('user-2'), created.id, debt({}));
      expect((yield* Effect.flip(stranger))._tag).toBe('DebtNotFound');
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
