import { Effect } from 'effect';

import { listAccounts } from '../account/manage-accounts';
import { budgetPeriodView } from '../budget/manage-budgets';
import { listCategories } from '../category/manage-categories';
import { debtsView } from '../debt/manage-debts';
import { listSalaries } from '../salary/manage-salaries';
import { listSubscriptions } from '../subscription/manage-subscriptions';
import { periodView } from '../transaction/manage-transactions';
import type { UserId } from '../../domain/user/user';

// Every figure comes from the same use case as its detail screen, so the
// two always agree.
export const homeView = Effect.fn('homeView')(function* (userId: UserId, today: string) {
  const [period, budgets, allAccounts, categories, debts, allSubscriptions, salaries] =
    yield* Effect.all(
      [
        periodView(userId, undefined, today),
        budgetPeriodView(userId, undefined, today),
        listAccounts(userId),
        listCategories(userId),
        debtsView(userId, today),
        listSubscriptions(userId),
        listSalaries(userId),
      ],
      { concurrency: 'unbounded' },
    );
  const accounts = allAccounts.filter((a) => !a.archived);
  const subscriptions = allSubscriptions
    .filter((s) => s.nextDue !== null)
    .sort((a, b) => (a.nextDue ?? '').localeCompare(b.nextDue ?? ''))
    .slice(0, 5);
  return {
    period: period.period,
    totals: period.totals.map((t) => {
      const cat = categories.find((c) => c.id === t.categoryId);
      return {
        ...t,
        parentId: cat?.parentId ?? null,
        name: cat?.name ?? 'Deleted Category',
      };
    }),
    categories,
    budgets,
    accounts,
    netWorth: debts.netWorth,
    paydayGroups: debts.groupedBy === 'payday' ? debts.groups.slice(0, 3) : [],
    nextPaydays: salaries
      .flatMap((s) => (s.nextPayday ? [{ name: s.name, date: s.nextPayday.date }] : []))
      .sort((a, b) => a.date.localeCompare(b.date)),
    subscriptions,
  };
});
