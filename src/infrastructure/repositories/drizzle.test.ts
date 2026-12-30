import { Effect } from 'effect';
import type { Layer } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  addAccount,
  listAccounts,
  reorderAccounts,
} from '../../application/account/manage-accounts';
import {
  addCategory,
  listCategories,
  setCategoryHidden,
} from '../../application/category/manage-categories';
import { budgetPeriodView, setBudget } from '../../application/budget/manage-budgets';
import { addDebt, debtsView, editDebt, payInstallment } from '../../application/debt/manage-debts';
import {
  deleteTransaction,
  editTransaction,
  recentCategories,
  recordTransaction,
} from '../../application/transaction/manage-transactions';
import { importStatement, reviewStatement } from '../../application/statement/import-statement';
import { TransactionRepository } from '../../application/transaction/transaction-repository';
import { resetUserData } from '../../application/user/reset-user-data';
import {
  addTemplate,
  listTemplates,
  recordTemplate,
} from '../../application/template/manage-templates';
import { setUpNewUser } from '../../application/user/set-up-new-user';
import { UserDataRepository } from '../../application/user/user-data-repository';
import {
  starterSubcategoriesFor,
  systemCategoriesFor,
  systemCategoryId,
} from '../../domain/category/category';
import { addDays } from '../../domain/schedule/recurrence';
import { UserId } from '../../domain/user/user';
import { createDb } from '../db/database';
import { user } from '../db/schema';
import { openTestD1 } from '../db/test-d1';
import { DrizzleRepositories } from './drizzle';

const debt = (tenor: number) => ({
  lender: { preset: 'bca' },
  label: 'Renovation',
  currency: 'IDR' as const,
  amount: 1_000_000,
  start: '2027-01-20',
  repayment: { kind: 'monthly' as const, tenor, dueDay: 5 },
  disbursement: null,
});

// Runs on a throwaway local D1, which enforces the foreign keys and the limit
// of 100 variables a query that the in-memory repositories cannot.
describe('Drizzle repositories on D1', () => {
  let db: Awaited<ReturnType<typeof openTestD1>>;

  const run = <A, E>(
    effect: Effect.Effect<A, E, Layer.Success<ReturnType<typeof DrizzleRepositories>>>,
  ) => Effect.runPromise(effect.pipe(Effect.provide(DrizzleRepositories(createDb(db.d1)))));

  const signUp = async (id: string) => {
    const userId = UserId.make(id);
    await createDb(db.d1)
      .insert(user)
      .values({ id, name: id, email: `${id}@example.com` });
    await run(setUpNewUser(userId));
    return userId;
  };

  beforeAll(async () => {
    db = await openTestD1();
    await db.migrate(db.migrationFiles);
  }, 30_000);

  afterAll(() => db?.close());

  it('gives a new User every System category', async () => {
    const userId = await signUp('new-user');

    const categories = await run(listCategories(userId));

    expect(new Set(categories.map((c) => c.id))).toEqual(
      new Set(
        [...systemCategoriesFor(userId), ...starterSubcategoriesFor(userId)].map((c) => c.id),
      ),
    );
  });

  it('saves every Installment of a Debt with the longest tenor', async () => {
    const userId = await signUp('borrower');

    const added = await run(addDebt(userId, debt(120)));

    expect(added.installments.map((i) => i.number)).toEqual(
      Array.from({ length: 120 }, (_, index) => index + 1),
    );
  });

  it('edits a Debt, and undoes a part payment with its Expense', async () => {
    const userId = await signUp('card-holder');
    const [cash] = await run(listAccounts(userId));
    const oneTime = {
      ...debt(1),
      repayment: { kind: 'one-time' as const, dueDate: '2027-02-05', minimumPercent: 10 },
    };
    const { id } = await run(addDebt(userId, oneTime));
    await run(editDebt(userId, id, { ...oneTime, label: 'Card', amount: 2_000_000 }));
    const load = async () => (await run(debtsView(userId, '2027-01-20'))).debts[0];
    const next = (await load()).installments[0];
    expect(next.amount).toBe(2_000_000);

    const date = '2027-01-21';
    await run(
      payInstallment(userId, {
        installmentId: next.id,
        accountId: cash.id,
        date,
        amount: 200_000,
      }),
    );
    const paid = await load();
    expect(paid).toMatchObject({ label: 'Card', minimumPercent: 10, remaining: 1_800_000 });
    expect(paid.installments.map((i) => i.dueDate)).toEqual(['2027-02-05', '2027-03-05']);

    // Finn recorded the payment, and editing it does not change that.
    const [expense] = await run(
      Effect.flatMap(TransactionRepository, (t) => t.listBetween(userId, date, date)),
    );
    expect(expense).toMatchObject({ generated: true });
    if (expense.kind === 'expense') {
      const { accountId, categoryId, amount } = expense;
      const input = { kind: 'expense' as const, accountId, categoryId, amount, date, note: 'Card' };
      await run(editTransaction(userId, expense.id, input));
      await run(recordTransaction(userId, { ...input, note: 'By hand' }));
    }
    const saved = await run(
      Effect.flatMap(TransactionRepository, (t) => t.listBetween(userId, date, date)),
    );
    expect(new Map(saved.map((t) => [t.note, 'generated' in t && t.generated]))).toEqual(
      new Map([
        ['Card', true],
        ['By hand', false],
      ]),
    );

    const payment = paid.installments[0].paidBy;
    expect(payment).not.toBeNull();
    if (payment !== null) {
      await run(deleteTransaction(userId, payment));
    }
    expect((await load()).installments).toMatchObject([
      { dueDate: '2027-02-05', amount: 2_000_000, paidBy: null },
    ]);
  });

  it('shows a Debt from a dropped or custom Lender under Others, with its old name', async () => {
    const userId = await signUp('old-borrower');
    const add = (id: string, lender: string, name: string) =>
      db.d1
        .prepare(
          `insert into debt(id, user_id, lender, name, currency, principal, monthly_rate_basis_points, admin_fee, monthly_fee, tenor, due_day, start, created_at, updated_at) values(?, ?, ?, ?, 'IDR', 1, 0, '{"kind":"fixed","amount":0}', 0, 1, 5, ?, 0, 0)`,
        )
        .bind(id, userId, lender, name, `2026-01-0${id.length}`);
    await db.d1.batch([
      add('a', '{"preset":"homecredit"}', 'Home Credit'),
      add('ab', '{"name":"Mum","icon":"gift","color":"#db2777"}', 'Mum'),
      add('abc', '{"preset":"kredivo"}', 'Kredivo'),
      add('abcd', '{"preset":"spaylater"}', 'SPayLater'),
    ]);

    const { debts } = await run(debtsView(userId, '2027-01-20'));

    expect(debts.map((d) => [d.lender.preset, d.name, d.label])).toEqual([
      ['other', 'Home Credit', null],
      ['other', 'Mum', null],
      ['kredivo', 'Kredivo', null],
      ['shopeepay', 'SPayLater', null],
    ]);
  });

  it('keeps one named Budget a Period for each Category', async () => {
    const userId = await signUp('budgeter');
    const categoryId = systemCategoryId(userId, 'expense', 'Food & Drinks');
    const set = (name: string, amount: number) =>
      run(setBudget(userId, { name, categoryId, amount, currency: 'IDR' }, '2027-01-20'));
    await set('Eating', 1_000_000);
    await set('Eating out', 2_000_000);

    const view = await run(budgetPeriodView(userId, undefined, '2027-01-20'));

    expect(view.branches.map((b) => b.parentBudget)).toMatchObject([
      { name: 'Eating out', categoryName: 'Food & Drinks', limit: 2_000_000 },
    ]);
  });

  it('imports a long Statement once, and forgets a row with its Transaction', async () => {
    const userId = await signUp('importer');
    const [cash] = await run(listAccounts(userId));
    const bca = await run(
      addAccount(userId, { look: { preset: 'bca' }, currency: 'IDR', startingBalance: 0 }),
    );
    const rows = Array.from({ length: 600 }, (_, index) => ({
      key: `row-${index}`,
      date: '2027-01-20',
      amount: index % 2 === 0 ? -1000 : 2000,
      description: `Row "${index}"`,
    }));
    const review = () => run(reviewStatement(userId, { accountId: bca.id, rows }));
    const { rows: reviewed } = await review();
    const input = {
      accountId: bca.id,
      rows: rows.map((row, index) => ({
        ...row,
        target:
          index === 0
            ? ({ kind: 'transfer', accountId: cash.id } as const)
            : reviewed[index].target,
      })),
      linked: [],
      matchBalance: { date: '2027-01-20', balance: 5_000_000 },
    };

    expect(await run(importStatement(userId, input))).toEqual({ recorded: 600 });
    expect(await run(importStatement(userId, input))).toEqual({ recorded: 0 });

    const accounts = await run(listAccounts(userId));
    expect(accounts.map((a) => a.balance)).toEqual([1000, 5_000_000]);
    const saved = await run(Effect.flatMap(TransactionRepository, (t) => t.listForAccount(bca.id)));
    expect(saved).toHaveLength(600);
    expect(saved.find((t) => t.note === 'Row "1"')).toMatchObject({
      kind: 'income',
      amount: 2000,
      generated: false,
    });

    await run(deleteTransaction(userId, saved[0].id));
    expect((await review()).rows.filter((row) => !row.imported)).toHaveLength(1);
  });

  it('records a Template on a year of days, and hides it from other Users', async () => {
    const userId = await signUp('commuter');
    const otherId = await signUp('onlooker');
    const [cash] = await run(listAccounts(userId));
    const train = await run(
      addTemplate(userId, {
        name: 'Train',
        kind: 'expense',
        accountId: cash.id,
        categoryId: systemCategoryId(userId, 'expense', 'Transport'),
        amount: 5000,
        note: 'To "work"',
      }),
    );
    const dates = Array.from({ length: 366 }, (_, day) => addDays('2027-01-01', day));

    expect(await run(recordTemplate(userId, train.id, dates))).toEqual({ recorded: 366 });

    const saved = await run(
      Effect.flatMap(TransactionRepository, (t) => t.listBetween(userId, dates[0], dates[365])),
    );
    expect(new Set(saved.map((t) => t.date))).toEqual(new Set(dates));
    expect(saved[0]).toMatchObject({
      kind: 'expense',
      amount: 5000,
      note: 'To "work"',
      generated: false,
    });
    expect((await run(listAccounts(userId)))[0].balance).toBe(-1_830_000);
    expect(await run(listTemplates(otherId))).toEqual([]);
    await expect(run(recordTemplate(otherId, train.id, dates))).rejects.toThrow(
      'That Template no longer exists.',
    );
  });

  it('lists the Categories a User picked, most used first', async () => {
    const userId = await signUp('regular');
    const otherId = await signUp('newcomer');
    const [cash] = await run(listAccounts(userId));
    const usd = await run(
      addAccount(userId, { look: { preset: 'cash' }, currency: 'USD', startingBalance: 0 }),
    );
    const food = systemCategoryId(userId, 'expense', 'Food & Drinks');
    const transport = systemCategoryId(userId, 'expense', 'Transport');
    const spend = (categoryId: typeof food, date: string) =>
      run(
        recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId,
          amount: 1000,
          date,
          note: '',
        }),
      );
    await spend(systemCategoryId(userId, 'expense', 'Shopping'), '2026-08-01');
    await spend(transport, '2026-11-01');
    await spend(food, '2026-11-02');
    await spend(food, '2026-11-03');
    await run(
      recordTransaction(userId, {
        kind: 'transfer',
        accountId: cash.id,
        toAccountId: usd.id,
        amount: 330_000,
        toAmount: 2000,
        fee: 6500,
        date: '2026-11-30',
        note: '',
      }),
    );

    expect(await run(recentCategories(userId, '2026-11-30'))).toEqual([food, transport]);
    expect(await run(recentCategories(otherId, '2026-11-30'))).toEqual([]);
  });

  it('clears one User and leaves another untouched', async () => {
    const fill = async (id: string) => {
      const userId = await signUp(id);
      const [cash] = await run(listAccounts(userId));
      const pets = await run(addCategory(userId, { name: 'Pets', kind: 'expense' }));
      const vet = await run(
        addCategory(userId, { name: 'Vet', kind: 'expense', parentId: pets.id }),
      );
      await run(setCategoryHidden(userId, systemCategoryId(userId, 'expense', 'Travel'), true));
      await run(
        recordTransaction(userId, {
          kind: 'expense',
          accountId: cash.id,
          categoryId: vet.id,
          amount: 50_000,
          date: '2027-01-20',
          note: '',
        }),
      );
      await run(
        addTemplate(userId, {
          name: 'Checkup',
          kind: 'expense',
          accountId: cash.id,
          categoryId: vet.id,
          amount: 50_000,
          note: '',
        }),
      );
      await run(addDebt(userId, debt(24)));
      return userId;
    };
    const counts = (userId: UserId) =>
      run(Effect.flatMap(UserDataRepository, (userData) => userData.counts(userId)));
    const filled = {
      accounts: 1,
      transactions: 1,
      budgets: 0,
      subscriptions: 0,
      salaries: 0,
      debts: 1,
      templates: 1,
      customCategories: 3,
    };
    const userId = await fill('resetting');
    const otherId = await fill('bystander');
    expect(await counts(userId)).toEqual(filled);

    await run(resetUserData(userId));

    expect(await counts(userId)).toEqual({
      ...filled,
      transactions: 0,
      debts: 0,
      templates: 0,
      customCategories: 1,
    });
    expect((await run(listCategories(userId))).some((c) => c.hidden)).toBe(false);
    expect(await counts(otherId)).toEqual(filled);
    expect((await run(debtsView(otherId, '2027-01-20'))).debts).toHaveLength(1);
  });

  it('appends Accounts in order and persists drag reorders per User', async () => {
    const userId = await signUp('sorter');
    const [cash] = await run(listAccounts(userId));
    const bca = await run(
      addAccount(userId, { look: { preset: 'bca' }, currency: 'IDR', startingBalance: 0 }),
    );
    const jago = await run(
      addAccount(userId, { look: { preset: 'jago' }, currency: 'IDR', startingBalance: 0 }),
    );

    expect((await run(listAccounts(userId))).map((a) => [a.id, a.sortOrder])).toEqual([
      [cash.id, 0],
      [bca.id, 1],
      [jago.id, 2],
    ]);

    await run(reorderAccounts(userId, [jago.id, cash.id, bca.id]));

    expect((await run(listAccounts(userId))).map((a) => [a.id, a.sortOrder])).toEqual([
      [jago.id, 0],
      [cash.id, 1],
      [bca.id, 2],
    ]);
  });
});
