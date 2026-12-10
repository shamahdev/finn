import { Effect, Option } from 'effect';

import {
  computeNetWorthHistory,
  periodHistoryDates,
} from '../../domain/net-worth/net-worth-history';
import { addDays } from '../../domain/schedule/recurrence';
import type { UserId } from '../../domain/user/user';
import { listAccounts } from '../account/manage-accounts';
import { budgetPeriodView } from '../budget/manage-budgets';
import { listCategories } from '../category/manage-categories';
import { debtsView } from '../debt/manage-debts';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { listSalaries } from '../salary/manage-salaries';
import { listSubscriptions } from '../subscription/manage-subscriptions';
import { periodView } from '../transaction/manage-transactions';
import { TransactionRepository } from '../transaction/transaction-repository';

// Every figure comes from the same use case as its detail screen, so the
// two always agree.
export const homeView = Effect.fn('homeView')(function* (userId: UserId, today: string) {
  const transactionsRepo = yield* TransactionRepository;
  const ratesRepo = yield* ExchangeRateRepository;

  const [period, budgets, allAccounts, categories, debts, allSubscriptions, salaries, latestRate] =
    yield* Effect.all(
      [
        periodView(userId, undefined, today),
        budgetPeriodView(userId, undefined, today),
        listAccounts(userId),
        listCategories(userId),
        debtsView(userId, today),
        listSubscriptions(userId),
        listSalaries(userId),
        ratesRepo.latest(),
      ],
      { concurrency: 'unbounded' },
    );

  const historyDates = periodHistoryDates(period.period, period.periodStartDay, today, 6);
  const earliestDate = historyDates[0]?.date ?? today;
  const transactionsAfterEarliest = yield* transactionsRepo.listBetween(
    userId,
    addDays(earliestDate, 1),
    '9999-12-31',
  );
  const netWorthHistory = computeNetWorthHistory({
    dates: historyDates,
    accounts: allAccounts,
    transactionsAfterEarliest,
    debts: debts.debts,
    latestRate: Option.getOrNull(latestRate),
  });

  const accounts = allAccounts.filter((a) => !a.archived);
  const archivedAccounts = allAccounts.filter((a) => a.archived);
  const accountsById = new Map(allAccounts.map((a) => [a.id, a]));
  const recentTransactions = period.transactions
    .filter((t) => !(t.kind === 'expense' && t.transferId !== null))
    .slice(0, 6)
    .map((t) => {
      const account = accountsById.get(t.accountId);
      const toAccount = t.kind === 'transfer' ? accountsById.get(t.toAccountId) : undefined;
      return {
        ...t,
        accountName: account?.name ?? 'Deleted Account',
        accountPreset: account?.preset ?? null,
        accountIcon: account?.icon ?? ('wallet' as const),
        accountColor: account?.color ?? '#475569',
        currency: account?.currency ?? ('IDR' as const),
        toAccountName: toAccount?.name ?? null,
        toCurrency: toAccount?.currency ?? null,
      };
    });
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
    archivedAccounts,
    allAccounts,
    defaultCurrency: period.defaultCurrency,
    recentTransactions,
    exchangeRate: Option.getOrNull(latestRate),
    netWorth: debts.netWorth,
    netWorthHistory,
    paydayGroups: debts.groupedBy === 'payday' ? debts.groups.slice(0, 3) : [],
    nextPaydays: salaries
      .flatMap((s) => (s.nextPayday ? [{ name: s.name, date: s.nextPayday.date }] : []))
      .sort((a, b) => a.date.localeCompare(b.date)),
    subscriptions,
  };
});
