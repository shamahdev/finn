import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { listAccounts } from '../../application/account/manage-accounts';
import { listCategories } from '../../application/category/manage-categories';
import { debtsView } from '../../application/debt/manage-debts';
import { listSalaries } from '../../application/salary/manage-salaries';
import { listSubscriptions } from '../../application/subscription/manage-subscriptions';
import { buildBillsCalendar } from '../../domain/bills/bills-calendar';
import { todayIn } from '../../domain/period/period';
import { requireUserId } from '../server/current-user';
import { runQuery } from '../server/run-use-case';

const MonthInput = Schema.Struct({
  month: Schema.optional(Schema.String),
});

export const getBillsPage = createServerFn({ method: 'GET' })
  .validator((input: { month?: string } | undefined) =>
    Schema.decodeUnknownSync(MonthInput)(input ?? {}),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId('read');
    const today = todayIn('Asia/Jakarta');
    const monthKey =
      data.month && /^\d{4}-\d{2}$/.test(data.month) ? data.month : today.slice(0, 7);

    const { subscriptions, debts, salaries, accounts, categories } = await runQuery(
      Effect.all(
        {
          subscriptions: listSubscriptions(userId),
          debts: debtsView(userId, today),
          salaries: listSalaries(userId),
          accounts: listAccounts(userId),
          categories: listCategories(userId),
        },
        { concurrency: 'unbounded' },
      ),
    );

    return {
      bills: {
        today,
        calendar: buildBillsCalendar({
          monthKey,
          today,
          subscriptions,
          debts: debts.debts,
        }),
      },
      subscriptions: {
        subscriptions,
        accounts,
        categories,
        today,
      },
      salaries: {
        salaries,
        accounts,
        today,
      },
      debts: {
        view: debts,
        accounts,
        today,
      },
    };
  });
