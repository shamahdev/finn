import { Effect } from 'effect';
import type { Layer } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { listAccounts } from '../../application/account/manage-accounts';
import {
  addCategory,
  listCategories,
  setCategoryHidden,
} from '../../application/category/manage-categories';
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
  lender: { preset: 'kta' },
  currency: 'IDR' as const,
  principal: 12_000_000,
  monthlyRateBasisPoints: 100,
  adminFee: { kind: 'fixed' as const, amount: 0 },
  monthlyFee: 0,
  tenor,
  dueDay: 5,
  start: '2027-01-20',
  installment: null,
  disbursedTo: null,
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
