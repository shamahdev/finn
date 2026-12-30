import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestD1 } from './test-d1';

const migration = '0010_account_sort_order.sql';

describe('account sort order migration', () => {
  let db: Awaited<ReturnType<typeof openTestD1>>;

  beforeAll(async () => {
    db = await openTestD1();
    await db.migrate(db.migrationFiles.filter((file) => file < migration));
    const add = (
      id: string,
      userId: string,
      createdAt: number,
      isDefaultExpense = 0,
      isDefaultIncome = 0,
    ) =>
      db.d1
        .prepare(
          "insert into account(id, user_id, name, icon, color, currency, starting_balance, is_default_expense, is_default_income, created_at, updated_at) values(?, ?, ?, 'wallet', '#475569', 'IDR', 0, ?, ?, ?, ?)",
        )
        .bind(id, userId, id, isDefaultExpense, isDefaultIncome, createdAt, createdAt);
    await db.d1.batch([
      db.d1.prepare(
        "insert into user(id, name, email, email_verified, created_at, updated_at) values('u1', 'u1', 'u1@example.com', 1, 0, 0), ('u2', 'u2', 'u2@example.com', 1, 0, 0)",
      ),
      add('cash', 'u1', 100),
      add('bca', 'u1', 200, 0, 1),
      add('gopay', 'u1', 300, 1, 0),
      add('jago', 'u1', 150),
      add('u2-cash', 'u2', 50),
      add('u2-bni', 'u2', 80),
    ]);
    await db.migrate([migration]);
  }, 30_000);

  afterAll(() => db?.close());

  it('seeds sort_order per user with defaults first and created_at next', async () => {
    const { results } = await db.d1
      .prepare('select user_id, id, sort_order from account order by user_id, sort_order')
      .all();
    expect(results).toEqual([
      { user_id: 'u1', id: 'gopay', sort_order: 0 },
      { user_id: 'u1', id: 'bca', sort_order: 1 },
      { user_id: 'u1', id: 'cash', sort_order: 2 },
      { user_id: 'u1', id: 'jago', sort_order: 3 },
      { user_id: 'u2', id: 'u2-cash', sort_order: 0 },
      { user_id: 'u2', id: 'u2-bni', sort_order: 1 },
    ]);
  });
});
