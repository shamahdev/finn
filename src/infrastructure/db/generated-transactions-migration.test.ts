import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestD1 } from './test-d1';

const migration = '0007_generated_transactions.sql';

describe('generated transactions migration', () => {
  let db: Awaited<ReturnType<typeof openTestD1>>;

  beforeAll(async () => {
    db = await openTestD1();
    await db.migrate(db.migrationFiles.filter((file) => file < migration));
    const category = (id: string, name: string, kind: string) =>
      db.d1
        .prepare(
          "insert into category(id, user_id, name, kind, system, hidden, created_at, updated_at) values(?, 'u', ?, ?, 1, 0, 0, 0)",
        )
        .bind(id, name, kind);
    const add = (id: string, kind: string, categoryId: string, note: string) =>
      db.d1
        .prepare(
          `insert into "transaction"(id, user_id, kind, date, note, account_id, amount, category_id, created_at, updated_at) values(?, 'u', ?, '2026-12-01', ?, 'cash', 1, ?, 0, 0)`,
        )
        .bind(id, kind, note, categoryId);
    await db.d1.batch([
      db.d1.prepare(
        "insert into user(id, name, email, email_verified, created_at, updated_at) values('u', 'u', 'u@example.com', 1, 0, 0)",
      ),
      db.d1.prepare(
        "insert into account(id, user_id, name, icon, color, currency, starting_balance, created_at, updated_at) values('cash', 'u', 'Cash', 'wallet', '#475569', 'IDR', 0, 0, 0)",
      ),
      category('debt', 'Debt Payment', 'expense'),
      category('loan', 'Loan Disbursement', 'income'),
      category('food', 'Food & Drinks', 'expense'),
      add('by-hand', 'expense', 'food', 'Mum repayment'),
      add('debt-by-hand', 'expense', 'debt', 'Paid Mum back'),
      add('debt-payment', 'expense', 'debt', 'BCA installment 1 of 3'),
      add('disbursement', 'income', 'loan', 'Loan from BCA'),
      add('posted', 'expense', 'food', 'Catering'),
      add('fee', 'expense', 'food', 'Transfer fee'),
      db.d1.prepare(`update "transaction" set scheduled_for = '2026-12-01' where id = 'posted'`),
      db.d1.prepare(`update "transaction" set transfer_id = 'by-hand' where id = 'fee'`),
    ]);
    await db.migrate([migration]);
  }, 30_000);

  afterAll(() => db?.close());

  it('marks what Finn recorded and leaves what the User recorded', async () => {
    const { results } = await db.d1
      .prepare('select id from "transaction" where generated = 1 order by id')
      .all();
    expect(results.map((row) => row.id)).toEqual(['debt-payment', 'disbursement', 'fee', 'posted']);
  });
});
