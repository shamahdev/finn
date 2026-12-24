import { Link, createFileRoute } from '@tanstack/solid-router';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { Show, createMemo } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel } from '../../domain/period/period';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { ChevronLeftIcon } from '../../presentation/components/icons';
import { NetWorthChart } from '../../presentation/components/net-worth-chart';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { SectionCard } from '../../presentation/components/section-card';
import { PageHeader } from '../../presentation/components/ui-primitives';
import { getHome } from '../../presentation/home/home.functions';

export const Route = createFileRoute('/_app/stats')({
  head: () => ({ meta: [{ title: 'Stats · Finn' }] }),
  loader: () => getHome({ data: {} }),
  component: Stats,
});

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const formatTotals = (items: ReadonlyArray<{ currency: Currency; total: number }>) => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.total);
  }
  return totals.size === 0
    ? formatMoney(0, 'IDR')
    : [...totals].map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');
};

const tileClass =
  'flex min-w-0 flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 text-inherit no-underline shadow-2xs transition-colors hover:border-(--ui-input)';

function Stats() {
  const data = Route.useLoaderData();
  const privacy = usePrivacy();

  const expenses = createMemo(() => data().totals.filter((t) => t.kind === 'expense'));
  const incomes = createMemo(() => data().totals.filter((t) => t.kind === 'income'));
  const budgets = () => data().budgets;

  const budgetValue = () => {
    const { totalDailySafeToSpend, totalBudgeted, totalSpent, defaultCurrency } = budgets();
    if (totalDailySafeToSpend !== null) {
      return `${privacy.money(totalDailySafeToSpend, defaultCurrency)}/day`;
    }
    if (budgets().branches.length === 0) {
      return 'Set a budget';
    }
    if (totalSpent === null || !totalBudgeted) {
      return 'Unavailable';
    }
    return privacy.mask(`${Math.round((totalSpent / totalBudgeted) * 100)}% used`, '••%');
  };

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        leading={
          <Link
            to="/"
            aria-label="Back to home"
            class="inline-flex size-9 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-surface) text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) md:hidden"
          >
            <ChevronLeftIcon class="size-4" />
          </Link>
        }
        title="Stats"
        subtitle={`${periodLabel(data().period)} (${compactDate(data().period.start)} to ${compactDate(data().period.end)})`}
      />

      <div class="grid gap-3 sm:grid-cols-3">
        <Link to="/transactions" search={{ kind: 'expense' }} class={tileClass}>
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Spent</span>
          <span class="truncate text-lg font-semibold tabular-nums">
            {privacy.mask(formatTotals(expenses()))}
          </span>
          <Show when={data().spendingComparison.deltaPercent !== null}>
            <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
              <span
                class={
                  (data().spendingComparison.deltaPercent ?? 0) <= 0
                    ? 'font-medium text-(--finn-positive)'
                    : 'font-medium text-(--finn-danger)'
                }
              >
                {privacy.mask(
                  `${(data().spendingComparison.deltaPercent ?? 0) > 0 ? '+' : ''}${data().spendingComparison.deltaPercent ?? 0}%`,
                  '••%',
                )}
              </span>{' '}
              vs last period
            </span>
          </Show>
        </Link>
        <Link to="/transactions" search={{ kind: 'income' }} class={tileClass}>
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Income</span>
          <span class="truncate text-lg font-semibold text-(--finn-positive) tabular-nums">
            {privacy.mask(formatTotals(incomes()))}
          </span>
        </Link>
        <Link to="/budgets" search={{}} class={tileClass}>
          <span class="text-xs font-medium text-(--ui-muted-foreground)">
            {budgets().totalDailySafeToSpend !== null ? 'Safe to spend' : 'Budgets'}
          </span>
          <span class="truncate text-lg font-semibold tabular-nums">{budgetValue()}</span>
          <Show when={budgets().totalDailySafeToSpend !== null}>
            <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
              {privacy.mask(`${budgets().totalPercent ?? 0}%`, '••%')} used ·{' '}
              {budgets().daysRemaining}d left
            </span>
          </Show>
        </Link>
      </div>

      <NetWorthChart history={data().netWorthHistory} />

      <SectionCard
        title="Cashflow"
        to="/transactions"
        linkLabel="See transactions"
        id="stats-cashflow"
      >
        <Tabs defaultValue="expense">
          <TabsList aria-label="Cashflow breakdown">
            <TabsTab value="expense">Spending</TabsTab>
            <TabsTab value="income">Income</TabsTab>
          </TabsList>
          <TabsPanel value="expense" class="pt-3">
            <CategoryBreakdown
              items={expenses()}
              categories={data().categories}
              emptyText="No spending this period."
            />
          </TabsPanel>
          <TabsPanel value="income" class="pt-3">
            <CategoryBreakdown
              items={incomes()}
              categories={data().categories}
              emptyText="No income this period."
            />
          </TabsPanel>
        </Tabs>
      </SectionCard>
    </div>
  );
}
