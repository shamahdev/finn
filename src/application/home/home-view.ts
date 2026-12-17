import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { computeBudgetPeriodView } from '../../domain/budget/budget-summary';
import type { ExchangeRateValue } from '../../domain/budget/budget-summary';
import { isOverdue, remainingDebt } from '../../domain/debt/debt';
import { groupByPayday } from '../../domain/debt/payday-groups';
import {
  computeNetWorthHistory,
  periodHistoryDates,
} from '../../domain/net-worth/net-worth-history';
import { periodOf, shiftPeriod } from '../../domain/period/period';
import { paydaysBetween } from '../../domain/salary/salary';
import { addDays } from '../../domain/schedule/recurrence';
import {
  computeSpendingComparison,
  summarizePeriod,
} from '../../domain/transaction/period-summary';
import type { UserId } from '../../domain/user/user';
import { listAccounts } from '../account/manage-accounts';
import { BudgetRepository } from '../budget/budget-repository';
import { listCategories } from '../category/manage-categories';
import { DebtRepository } from '../debt/debt-repository';
import { computeNetWorth } from '../debt/manage-debts';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { nextPayday } from '../salary/manage-salaries';
import { SalaryRepository } from '../salary/salary-repository';
import { listSubscriptions } from '../subscription/manage-subscriptions';
import { TransactionRepository } from '../transaction/transaction-repository';
import { UserSettingsRepository } from '../user-settings/user-settings-repository';

// Fetches each underlying table once per Home load and computes every figure
// with the same domain functions as its detail screen.
export const homeView = Effect.fn('homeView')(function* (userId: UserId, today: string) {
  const settingsRepo = yield* UserSettingsRepository;
  const budgetsRepo = yield* BudgetRepository;
  const debtsRepo = yield* DebtRepository;
  const salariesRepo = yield* SalaryRepository;
  const transactionsRepo = yield* TransactionRepository;
  const ratesRepo = yield* ExchangeRateRepository;

  const [
    settings,
    allAccounts,
    categories,
    budgetEntries,
    allDebts,
    allSubscriptions,
    rawSalaries,
    latestRate,
  ] = yield* Effect.all(
    [
      settingsRepo.get(userId),
      listAccounts(userId),
      listCategories(userId),
      budgetsRepo.listFor(userId),
      debtsRepo.listFor(userId),
      listSubscriptions(userId),
      salariesRepo.listFor(userId),
      ratesRepo.latest(),
    ],
    { concurrency: 'unbounded' },
  );

  const period = periodOf(today, settings.periodStartDay);
  const previousPeriod = shiftPeriod(period, -1, settings.periodStartDay);
  const historyDates = periodHistoryDates(period, settings.periodStartDay, today, 6);
  const historyStart = addDays(historyDates[0]?.date ?? today, 1);
  const txStart = [historyStart, period.start, previousPeriod.start].reduce((earliest, date) =>
    date < earliest ? date : earliest,
  );

  const allRelevantTransactions = yield* transactionsRepo.listBetween(
    userId,
    txStart,
    '9999-12-31',
  );
  const inPeriod = allRelevantTransactions.filter(
    (t) => t.date >= period.start && t.date <= period.end,
  );
  const inPreviousPeriod = allRelevantTransactions.filter(
    (t) => t.date >= previousPeriod.start && t.date <= previousPeriod.end,
  );
  const transactionsAfterEarliest = allRelevantTransactions.filter((t) => t.date >= historyStart);

  const accountsById = new Map(allAccounts.map((a) => [a.id, a]));
  const currencyOf = (accountId: AccountId) => accountsById.get(accountId)?.currency ?? 'IDR';
  const periodTotals = summarizePeriod(inPeriod, currencyOf);

  const latestRateValue: ExchangeRateValue | null = Option.getOrNull(latestRate);
  const spendingComparison = computeSpendingComparison({
    currentTransactions: inPeriod,
    previousTransactions: inPreviousPeriod,
    currencyOf,
    targetCurrency: settings.currency,
    rate: latestRateValue,
  });
  const expenses = inPeriod.flatMap((t) => {
    if (t.kind !== 'expense') {
      return [];
    }
    const currency = accountsById.get(t.accountId)?.currency;
    if (!currency) {
      return [];
    }
    return [{ categoryId: t.categoryId, amount: t.amount, currency, date: t.date }];
  });

  const budgetCurrencies = new Set(
    budgetEntries.flatMap((entry) => (entry.currency ? [entry.currency] : [])),
  );
  const datesNeedingRate =
    budgetCurrencies.size === 0
      ? []
      : [
          ...new Set(
            expenses
              .filter(
                (expense) => budgetCurrencies.size > 1 || !budgetCurrencies.has(expense.currency),
              )
              .map((e) => e.date),
          ),
        ];
  const rateEntries =
    datesNeedingRate.length === 0
      ? []
      : yield* Effect.all(
          datesNeedingRate.map((date) =>
            ratesRepo
              .onOrBefore(date)
              .pipe(
                Effect.map((rate): readonly [string, ExchangeRateValue | null] => [
                  date,
                  Option.getOrElse(rate, () => latestRateValue),
                ]),
              ),
          ),
          { concurrency: 'unbounded' },
        );
  const rateByDate = new Map<string, ExchangeRateValue | null>(rateEntries);

  const budgets = computeBudgetPeriodView({
    period,
    currentPeriodKey: period.key,
    today,
    categories,
    entries: budgetEntries,
    expenses,
    rateForDate: (date) => rateByDate.get(date) ?? latestRateValue,
    latestRate: latestRateValue,
    defaultCurrency: settings.currency,
    warningThreshold: settings.budgetWarningThreshold,
  });

  const debtSummaries = allDebts.map((debt) => ({
    ...debt,
    remaining: remainingDebt(debt.installments),
    total: debt.installments.reduce((sum, i) => sum + i.amount, 0),
    overdue: debt.installments.filter((i) => isOverdue(i, today)).length,
  }));
  const unpaid = allDebts.flatMap((debt) =>
    debt.installments
      .filter((i) => i.paidBy === null)
      .map((i) => ({
        ...i,
        debtName: debt.name,
        currency: debt.currency,
        overdue: isOverdue(i, today),
      })),
  );
  const dueDates = unpaid.map((i) => i.dueDate).sort();
  const firstDue = dueDates[0];
  const lastDue = dueDates.at(-1);
  const paydays =
    firstDue && lastDue
      ? rawSalaries.flatMap((salary) =>
          paydaysBetween(salary, addDays(firstDue, -400), lastDue).map((payday) => payday.date),
        )
      : [];
  const paydayGroups =
    paydays.length > 0 ? groupByPayday(unpaid, paydays, settings.periodStartDay).slice(0, 3) : [];
  const currentNetWorth = computeNetWorth(allAccounts, allDebts, latestRate);

  const netWorthHistory = computeNetWorthHistory({
    dates: historyDates,
    accounts: allAccounts,
    transactionsAfterEarliest,
    debts: debtSummaries,
    latestRate: latestRateValue,
  });

  const accounts = allAccounts.filter((a) => !a.archived);
  const archivedAccounts = allAccounts.filter((a) => a.archived);
  const enrichTransaction = (t: (typeof allRelevantTransactions)[number]) => {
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
  };
  const recentTransactions = inPeriod
    .filter((t) => !(t.kind === 'expense' && t.transferId !== null))
    .slice(0, 6)
    .map(enrichTransaction);
  const visibleTransactions = allRelevantTransactions.filter(
    (t) => !(t.kind === 'expense' && t.transferId !== null),
  );
  const recentTransactionsByAccount: Record<
    string,
    ReadonlyArray<ReturnType<typeof enrichTransaction>>
  > = {};
  for (const account of accounts) {
    recentTransactionsByAccount[account.id] = visibleTransactions
      .filter(
        (t) =>
          t.accountId === account.id || (t.kind === 'transfer' && t.toAccountId === account.id),
      )
      .slice(0, 6)
      .map(enrichTransaction);
  }
  const subscriptions = allSubscriptions
    .filter((s) => s.nextDue !== null)
    .sort((a, b) => (a.nextDue ?? '').localeCompare(b.nextDue ?? ''))
    .slice(0, 5);
  const nextPaydays = rawSalaries
    .flatMap((salary) => {
      const next = nextPayday(salary);
      return next ? [{ name: salary.name, date: next.date }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    period,
    totals: periodTotals.map((t) => {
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
    defaultCurrency: settings.currency,
    recentTransactions,
    recentTransactionsByAccount,
    spendingComparison,
    exchangeRate: latestRateValue,
    netWorth: currentNetWorth,
    netWorthHistory,
    paydayGroups,
    nextPaydays,
    subscriptions,
  };
});
