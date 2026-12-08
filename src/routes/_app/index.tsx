import { Link, createFileRoute, useNavigate } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { Separator } from '@ui-sdk/solid/separator';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { For, Show, createMemo } from 'solid-js';
import type { ParentProps } from 'solid-js';

import type { BudgetItemView, BudgetStatus } from '../../domain/budget/budget-summary';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel } from '../../domain/period/period';
import { AccountBadge } from '../../presentation/components/account-badge';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import { ArrowRightIcon, PlusIcon } from '../../presentation/components/icons';
import { NetWorthChart } from '../../presentation/components/net-worth-chart';
import { getHome } from '../../presentation/home/home.functions';

export const Route = createFileRoute('/_app/')({
  head: () => ({ meta: [{ title: 'Dashboard · Finn' }] }),
  loader: () => getHome(),
  component: Home,
});

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

type TotalItem = {
  categoryId: string;
  name: string;
  total: number;
  currency: Currency;
};

const sumByCurrency = (items: ReadonlyArray<TotalItem>) => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.total);
  }
  return [...totals.entries()];
};

const formatCurrencySummary = (entries: ReadonlyArray<[Currency, number]>) =>
  entries.length === 0
    ? formatMoney(0, 'IDR')
    : entries.map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');

function SectionCard(
  props: ParentProps<{
    title: string;
    to: string;
    linkLabel?: string;
    id: string;
    class?: string;
  }>,
) {
  return (
    <section
      class={`flex min-w-0 flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs sm:p-5 ${props.class ?? ''}`}
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id={props.id} class="text-sm font-semibold">
          {props.title}
        </h2>
        <Link
          to={props.to}
          class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <span>{props.linkLabel ?? 'View all'}</span>
          <ArrowRightIcon class="size-3" />
        </Link>
      </div>
      {props.children}
    </section>
  );
}

const budgetSeverity = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 3;
    case 'near_limit':
      return 2;
    case 'on_track':
      return 1;
    default:
      return 0;
  }
};

const budgetMeterClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'bg-(--ui-destructive)';
    case 'near_limit':
      return 'bg-amber-500';
    default:
      return '';
  }
};

function Home() {
  const home = Route.useLoaderData();
  const navigate = useNavigate();
  const expenses = createMemo(() => home().totals.filter((t) => t.kind === 'expense'));
  const incomes = createMemo(() => home().totals.filter((t) => t.kind === 'income'));
  const expenseSummary = createMemo(() => formatCurrencySummary(sumByCurrency(expenses())));
  const incomeSummary = createMemo(() => formatCurrencySummary(sumByCurrency(incomes())));

  const topBudgets = createMemo<ReadonlyArray<BudgetItemView>>(() => {
    const items = home().budgets.branches.flatMap((b) => [
      ...(b.parentBudget ? [b.parentBudget] : []),
      ...b.children,
    ]);
    return [...items]
      .sort(
        (a, b) =>
          budgetSeverity(b.status) - budgetSeverity(a.status) ||
          (b.percent ?? -1) - (a.percent ?? -1),
      )
      .slice(0, 4);
  });

  return (
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-semibold">Dashboard</h1>
          <p class="text-sm text-(--ui-muted-foreground)">
            {periodLabel(home().period)} ({compactDate(home().period.start)} –{' '}
            {compactDate(home().period.end)})
          </p>
        </div>
        <Show
          when={home().accounts.length > 0}
          fallback={
            <Button data-variant="solid" onClick={() => void navigate({ to: '/accounts' })}>
              <PlusIcon />
              Add account
            </Button>
          }
        >
          <Button
            data-variant="solid"
            onClick={() =>
              void navigate({
                to: '/transactions',
                search: { period: undefined, new: 'expense' },
              })
            }
          >
            <PlusIcon />
            Record transaction
          </Button>
        </Show>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs transition-colors hover:border-(--ui-ring-border)">
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Net worth</span>
              <HelpTooltip label="About net worth">
                Account Balances minus Remaining debt, with USD at the latest Exchange rate.
              </HelpTooltip>
            </div>
            <Link
              to="/accounts"
              aria-label="View accounts"
              class="text-(--ui-muted-foreground) transition-colors hover:text-(--ui-foreground)"
            >
              <ArrowRightIcon class="size-3.5" />
            </Link>
          </div>
          <p class="truncate text-xl font-semibold tabular-nums">
            {home().netWorth === null ? 'Unavailable' : formatMoney(home().netWorth ?? 0, 'IDR')}
          </p>
        </div>
        <Link
          to="/transactions"
          class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 text-inherit no-underline shadow-2xs transition-colors hover:border-(--ui-ring-border)"
        >
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Spending</span>
          <p class="truncate text-xl font-semibold tabular-nums">{expenseSummary()}</p>
        </Link>
        <Link
          to="/transactions"
          class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 text-inherit no-underline shadow-2xs transition-colors hover:border-(--ui-ring-border)"
        >
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Income</span>
          <p class="truncate text-xl font-semibold tabular-nums">{incomeSummary()}</p>
        </Link>
        <Link
          to="/budgets"
          search={{}}
          class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 text-inherit no-underline shadow-2xs transition-colors hover:border-(--ui-ring-border)"
        >
          <span class="text-xs font-medium text-(--ui-muted-foreground)">
            {home().budgets.totalDailySafeToSpend !== null ? 'Safe to spend' : 'Budgeted'}
          </span>
          <p class="truncate text-xl font-semibold tabular-nums">
            {home().budgets.totalDailySafeToSpend !== null
              ? `${formatMoney(home().budgets.totalDailySafeToSpend ?? 0, home().budgets.defaultCurrency)}/day`
              : (home().budgets.totalBudgeted ?? 0) > 0
                ? home().budgets.totalSpent === null || home().budgets.totalBudgeted === null
                  ? 'Unavailable'
                  : `${Math.round(((home().budgets.totalSpent ?? 0) / (home().budgets.totalBudgeted ?? 1)) * 100)}% used`
                : 'None set'}
          </p>
          <Show when={home().budgets.totalDailySafeToSpend !== null}>
            <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
              {home().budgets.totalPercent ?? 0}% used · {home().budgets.daysRemaining}d left
            </span>
          </Show>
        </Link>
      </div>

      <NetWorthChart history={home().netWorthHistory} />

      <div class="grid gap-5 lg:grid-cols-12">
        <SectionCard title="Cashflow" to="/transactions" id="home-period" class="lg:col-span-7">
          <Tabs defaultValue="expense">
            <TabsList aria-label="Cashflow breakdown">
              <TabsTab value="expense">Spending</TabsTab>
              <TabsTab value="income">Income</TabsTab>
            </TabsList>
            <TabsPanel value="expense">
              <CategoryBreakdown
                items={expenses()}
                categories={home().categories}
                emptyText="No spending this period."
              />
            </TabsPanel>
            <TabsPanel value="income">
              <CategoryBreakdown
                items={incomes()}
                categories={home().categories}
                emptyText="No income this period."
              />
            </TabsPanel>
          </Tabs>
        </SectionCard>

        <SectionCard
          title="Accounts"
          to="/accounts"
          linkLabel="Manage"
          id="home-accounts"
          class="lg:col-span-5"
        >
          <Show
            when={home().accounts.length > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">
                No Accounts yet.{' '}
                <Link to="/accounts" class="underline">
                  Add one
                </Link>
                .
              </p>
            }
          >
            <ul class="flex flex-col gap-0.5 text-sm">
              <For each={home().accounts}>
                {(account) => (
                  <li class="-mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-(--ui-muted)/60">
                    <AccountBadge
                      preset={account.preset}
                      icon={account.icon}
                      color={account.color}
                    />
                    <span class="min-w-0 flex-1 truncate font-medium">{account.name}</span>
                    <span class="tabular-nums">
                      {formatMoney(account.balance, account.currency)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </SectionCard>
      </div>

      <SectionCard title="Budgets" to="/budgets" linkLabel="Manage" id="home-budgets">
        <Show
          when={home().budgets.branches.length > 0}
          fallback={
            <p class="text-sm text-(--ui-muted-foreground)">
              No Budgets set for this Period.{' '}
              <Link to="/budgets" search={{}} class="underline">
                Set a budget
              </Link>
              .
            </p>
          }
        >
          <div class="flex flex-col gap-3">
            <Show when={(home().budgets.totalBudgeted ?? 0) > 0}>
              <Meter
                value={Math.min(home().budgets.totalSpent ?? 0, home().budgets.totalBudgeted ?? 1)}
                min={0}
                max={home().budgets.totalBudgeted ?? 1}
                format={() =>
                  home().budgets.totalSpent === null || home().budgets.totalBudgeted === null
                    ? 'Unavailable'
                    : `${formatMoney(home().budgets.totalSpent ?? 0, home().budgets.defaultCurrency)} / ${formatMoney(home().budgets.totalBudgeted ?? 0, home().budgets.defaultCurrency)}`
                }
              >
                <MeterLabel class="text-sm font-medium">Total budgeted</MeterLabel>
                <MeterValue class="text-sm tabular-nums" />
                <MeterTrack class="relative">
                  <MeterIndicator class={budgetMeterClass(home().budgets.totalStatus)} />
                  <Show when={home().budgets.isCurrentPeriod}>
                    <span
                      aria-hidden="true"
                      style={{ left: `${home().budgets.timeProgressPercent}%` }}
                      class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/50"
                    />
                  </Show>
                </MeterTrack>
              </Meter>
            </Show>
            <Separator />
            <ul class="grid gap-3 sm:grid-cols-2">
              <For each={topBudgets()}>
                {(item) => (
                  <li>
                    <Meter
                      value={Math.min(item.spent ?? 0, item.limit)}
                      min={0}
                      max={item.limit}
                      format={() =>
                        item.spent === null
                          ? 'Unavailable'
                          : `${formatMoney(item.spent, item.currency)} / ${formatMoney(item.limit, item.currency)}`
                      }
                    >
                      <MeterLabel class="text-xs font-medium">{item.name}</MeterLabel>
                      <MeterValue class="text-xs tabular-nums" />
                      <MeterTrack>
                        <MeterIndicator class={budgetMeterClass(item.status)} />
                      </MeterTrack>
                    </Meter>
                  </li>
                )}
              </For>
            </ul>
          </div>
        </Show>
      </SectionCard>

      <div class="grid gap-5 md:grid-cols-2">
        <SectionCard title="Upcoming Paydays" to="/debts" id="home-paydays">
          <Show
            when={home().nextPaydays.length > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">
                <Link to="/salaries" class="underline">
                  Add a Salary
                </Link>{' '}
                to see Paydays and the Installments each one funds.
              </p>
            }
          >
            <ul class="flex flex-col gap-1.5 text-sm">
              <For each={home().nextPaydays}>
                {(payday) => (
                  <li class="flex justify-between gap-4">
                    <span class="font-medium">{payday.name}</span>
                    <span class="text-(--ui-muted-foreground)">{shortDate(payday.date)}</span>
                  </li>
                )}
              </For>
            </ul>
            <Show when={home().paydayGroups.length > 0}>
              <Separator />
              <For each={home().paydayGroups}>
                {(group) => (
                  <div class="flex flex-col gap-1.5 text-sm">
                    <h3 class="font-medium text-(--ui-muted-foreground)">{group.label} funds</h3>
                    <ul class="flex flex-col gap-1">
                      <For each={group.items}>
                        {(item) => (
                          <li class="flex justify-between gap-4">
                            <span class="min-w-0">
                              {item.debtName}, due {shortDate(item.dueDate)}
                              <Show when={item.overdue}>
                                <strong class="ms-2 text-(--ui-destructive)">Overdue</strong>
                              </Show>
                            </span>
                            <span class="shrink-0 tabular-nums">
                              {formatMoney(item.amount, item.currency)}
                            </span>
                          </li>
                        )}
                      </For>
                    </ul>
                  </div>
                )}
              </For>
            </Show>
          </Show>
        </SectionCard>

        <SectionCard title="Upcoming Subscriptions" to="/subscriptions" id="home-subscriptions">
          <Show
            when={home().subscriptions.length > 0}
            fallback={<p class="text-sm text-(--ui-muted-foreground)">No Subscriptions due.</p>}
          >
            <ul class="flex flex-col gap-0.5 text-sm">
              <For each={home().subscriptions}>
                {(subscription) => (
                  <li class="-mx-2 flex items-center justify-between gap-4 rounded-md px-2 py-1.5 transition-colors hover:bg-(--ui-muted)/60">
                    <div class="flex min-w-0 flex-col">
                      <span class="truncate font-medium">{subscription.name}</span>
                      <span class="text-xs text-(--ui-muted-foreground)">
                        {shortDate(subscription.nextDue ?? '')}
                      </span>
                    </div>
                    <span class="tabular-nums">
                      {formatMoney(subscription.charge, subscription.currency)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </SectionCard>
      </div>
    </div>
  );
}
