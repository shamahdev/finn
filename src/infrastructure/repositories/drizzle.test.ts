import { Effect } from 'effect';
import type { Layer } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { listAccounts } from '../../application/account/manage-accounts';
import {
  addCategory,
  listCategories,
  setCategoryHidden,
} from '../../application/category/manage-categories';
import { budgetPeriodView, removeBudget, setBudget } from '../../application/budget/manage-budgets';
import { addDebt, debtsView } from '../../application/debt/manage-debts';
import { recordTransaction } from '../../application/transaction/manage-transactions';
import { resetUserData } from '../../application/user/reset-user-data';
import { setUpNewUser } from '../../application/user/set-up-new-user';
import { UserDataRepository } from '../../application/user/user-data-repository';
import {
  starterSubcategoriesFor,
  systemCategoriesFor,
  systemCategoryId,
} from '../../domain/category/category';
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

  it('shows a Debt from a dropped or custom Lender under Others, with its old name', async () => {
    const userId = await signUp('old-borrower');
    const add = (id: string, lender: string, name: string) =>
      db.d1
        .prepare(
          `insert into debt(id, user_id, lender, name, currency, principal, monthly_rate_basis_points, admin_fee, monthly_fee, tenor, due_day, start, created_at, updated_at) values(?, ?, ?, ?, 'IDR', 1, 0, '{"kind":"fixed","amount":0}', 0, 1, 5, ?, 0, 0)`,
        )
        .bind(id, userId, lender, name, `2026-01-0${id.length}`);
    await db.d1.batch([
      add('a', '{"preset":"akulaku"}', 'Akulaku'),
      add('ab', '{"name":"Mum","icon":"gift","color":"#db2777"}', 'Mum'),
      add('abc', '{"preset":"kredivo"}', 'Kredivo'),
    ]);

    const { debts } = await run(debtsView(userId, '2027-01-20'));

    expect(debts.map((d) => [d.lender.preset, d.name, d.label])).toEqual([
      ['other', 'Akulaku', null],
      ['other', 'Mum', null],
      ['kredivo', 'Kredivo', null],
    ]);
  });

  it('keeps one Budget a Period for all spending and one for each Category', async () => {
    const userId = await signUp('budgeter');
    const otherId = await signUp('other-budgeter');
    const food = systemCategoryId(userId, 'expense', 'Food & Drinks');
    const set = (owner: UserId, name: string, categoryId: typeof food | null, amount: number) =>
      run(setBudget(owner, { name, categoryId, amount, currency: 'IDR' }, '2027-01-20'));
    await set(userId, 'Everything', null, 5_000_000);
    await set(userId, 'Monthly cap', null, 6_000_000);
    await set(userId, 'Eating', food, 1_000_000);
    await set(userId, 'Eating out', food, 2_000_000);
    await set(otherId, 'Mine', null, 100_000);

    const view = await run(budgetPeriodView(userId, undefined, '2027-01-20'));

    expect(view.allSpending).toMatchObject({ name: 'Monthly cap', limit: 6_000_000 });
    expect(view.branches.map((b) => b.parentBudget)).toMatchObject([
      { name: 'Eating out', categoryName: 'Food & Drinks', limit: 2_000_000 },
    ]);

    await run(removeBudget(userId, { categoryId: null }, '2027-01-20'));
    const after = await run(budgetPeriodView(userId, undefined, '2027-01-20'));
    expect(after.allSpending).toBeNull();
    expect(after.branches).toHaveLength(1);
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
      customCategories: 1,
    });
    expect((await run(listCategories(userId))).some((c) => c.hidden)).toBe(false);
    expect(await counts(otherId)).toEqual(filled);
    expect((await run(debtsView(otherId, '2027-01-20'))).debts).toHaveLength(1);
  });
});
