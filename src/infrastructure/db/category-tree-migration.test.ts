import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestD1 } from './test-d1';

const migration = '0004_category_tree.sql';

describe('category tree migration', () => {
  let db: Awaited<ReturnType<typeof openTestD1>>;

  const addUser = async (id: string) => {
    const insertCategory = (
      key: string,
      name: string,
      kind: string,
      system: number,
      parent: string | null = null,
    ) =>
      db.d1
        .prepare(
          'insert into category(id, user_id, parent_id, name, kind, system, hidden, created_at, updated_at) values(?, ?, ?, ?, ?, ?, 0, 0, 0)',
        )
        .bind(`${key}-${id}`, id, parent === null ? null : `${parent}-${id}`, name, kind, system);
    await db.d1.batch([
      db.d1
        .prepare(
          'insert into user(id, name, email, email_verified, created_at, updated_at) values(?, ?, ?, 1, 0, 0)',
        )
        .bind(id, id, `${id}@example.com`),
      insertCategory('bills', 'Bills', 'expense', 1),
      insertCategory('subs', 'Subscriptions', 'expense', 1),
      insertCategory('streaming', 'Streaming', 'expense', 0, 'subs'),
      insertCategory('family', 'Family', 'expense', 1),
      insertCategory('invest', 'Investments', 'expense', 1),
      insertCategory('freelance', 'Freelance', 'income', 1),
      insertCategory('returns', 'Investments', 'income', 1),
      insertCategory('own', 'Family', 'income', 0),
      db.d1
        .prepare(
          "insert into account(id, user_id, name, icon, color, currency, created_at, updated_at) values(?, ?, 'Cash', 'cash', '#fff', 'IDR', 0, 0)",
        )
        .bind(`cash-${id}`, id),
    ]);
  };
  const spend = (id: string, key: string) =>
    db.d1
      .prepare(
        `insert into "transaction"(id, user_id, kind, date, account_id, amount, category_id, created_at, updated_at) values(?, ?, 'expense', '2026-12-01', ?, 5, ?, 0, 0)`,
      )
      .bind(`spent-${key}-${id}`, id, `cash-${id}`, `${key}-${id}`)
      .run();
  const categoriesOf = async (id: string) => {
    const { results } = await db.d1
      .prepare('select id, name, parent_id, system from category where user_id = ? order by id')
      .bind(id)
      .all<{ id: string; name: string; parent_id: string | null; system: number }>();
    return Object.fromEntries(
      results.map((row) => [
        row.id.replace(`-${id}`, ''),
        [row.name, row.parent_id?.replace(`-${id}`, '') ?? null, row.system],
      ]),
    );
  };

  beforeAll(async () => {
    db = await openTestD1();
    await db.migrate(db.migrationFiles.filter((file) => file < migration));
    await addUser('idle');
    await addUser('investor');
    await spend('investor', 'invest');
    await spend('investor', 'subs');
    await db.migrate([migration]);
  }, 30_000);

  afterAll(() => db?.close());

  const moved = {
    bills: ['Bills & Utilities', null, 1],
    subs: ['Subscriptions', 'bills', 0],
    streaming: ['Streaming', 'bills', 0],
    family: ['Family & Pets', null, 1],
    freelance: ['Freelance & Business', null, 1],
    returns: ['Investment Returns', null, 1],
    own: ['Family', null, 0],
  };

  it('renames and nests Categories, and drops an unused Investments', async () => {
    expect(await categoriesOf('idle')).toEqual(moved);
  });

  it('keeps a used Investments as a custom Category, with every Transaction in place', async () => {
    expect(await categoriesOf('investor')).toEqual({ ...moved, invest: ['Investments', null, 0] });
    const { results } = await db.d1
      .prepare('select category_id from "transaction" order by id')
      .all<{ category_id: string }>();
    expect(results.map((row) => row.category_id)).toEqual(['invest-investor', 'subs-investor']);
  });
});
