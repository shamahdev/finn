import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestD1 } from './test-d1';

const migration = '0005_named_budgets_and_debt_labels.sql';

describe('named budgets migration', () => {
  let db: Awaited<ReturnType<typeof openTestD1>>;

  beforeAll(async () => {
    db = await openTestD1();
    await db.migrate(db.migrationFiles.filter((file) => file < migration));
    const budget = (id: string, from: string, currency: string | null, amount: number | null) =>
      db.d1
        .prepare(
          "insert into budget(id, user_id, category_id, effective_from, currency, amount, created_at, updated_at) values(?, 'u', 'food', ?, ?, ?, 1, 2)",
        )
        .bind(id, from, currency, amount);
    await db.d1.batch([
      db.d1.prepare(
        "insert into user(id, name, email, email_verified, created_at, updated_at) values('u', 'u', 'u@example.com', 1, 0, 0)",
      ),
      db.d1.prepare(
        "insert into category(id, user_id, name, kind, system, hidden, created_at, updated_at) values('food', 'u', 'Food & Drinks', 'expense', 1, 0, 0, 0)",
      ),
      budget('set', '2026-11', 'IDR', 3_000_000),
      budget('removed', '2026-12', null, null),
    ]);
    await db.migrate([migration]);
  }, 30_000);

  afterAll(() => db?.close());

  it('names every existing Budget after its Category', async () => {
    const { results } = await db.d1
      .prepare(
        'select id, name, category_id, effective_from, currency, amount from budget order by id',
      )
      .all();
    expect(results).toEqual([
      {
        id: 'removed',
        name: 'Food & Drinks',
        category_id: 'food',
        effective_from: '2026-12',
        currency: null,
        amount: null,
      },
      {
        id: 'set',
        name: 'Food & Drinks',
        category_id: 'food',
        effective_from: '2026-11',
        currency: 'IDR',
        amount: 3_000_000,
      },
    ]);
  });

  it('still refuses an amount without a currency', async () => {
    const insert = db.d1
      .prepare(
        "insert into budget(id, user_id, name, category_id, effective_from, amount, created_at, updated_at) values('bad', 'u', 'Cap', 'food', '2027-01', 5, 0, 0)",
      )
      .run();
    await expect(insert).rejects.toThrow(/CHECK/);
  });
});
