import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { Separator } from '@ui-sdk/solid/separator';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { For, Show, createMemo } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel } from '../../domain/period/period';
import { AccountBadge } from '../../presentation/components/account-badge';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import { PlusIcon } from '../../presentation/components/icons';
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
      class={`min-w-0 flex flex-col gap-3 rounded-lg border border-(--ui-border) p-4 sm:p-5 ${props.class ?? ''}`}
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id={props.id} class="text-base font-semibold">
          {props.title}
        </h2>
        <Link to={props.to} class="text-sm underline underline-offset-4">
          {props.linkLabel ?? 'View all'}
        </Link>
      </div>
      {props.children}
    </section>
  );
}

function CategoryBreakdown(props: { items: ReadonlyArray<TotalItem>; emptyText: string }) {
  const totalsByCurrency = createMemo(() => {
    const map = new Map<Currency, number>();
    for (const item of props.items) {
      map.set(item.currency, (map.get(item.currency) ?? 0) + item.total);
    }
    return map;
  });

  const sorted = createMemo(() => [...props.items].sort((a, b) => b.total - a.total));

  return (
    <Show
      when={sorted().length > 0}
      fallback={<p class="text-sm text-(--ui-muted-foreground)">{props.emptyText}</p>}
    >
      <ul class="flex flex-col gap-3">
        <For each={sorted()}>
          {(item) => (
            <li>
              <Meter
                value={item.total}
                min={0}
                max={totalsByCurrency().get(item.currency) || 1}
                format={() => formatMoney(item.total, item.currency)}
              >
                <MeterLabel>{item.name}</MeterLabel>
                <MeterValue class="tabular-nums" />
                <MeterTrack>
                  <MeterIndicator />
                </MeterTrack>
              </Meter>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}

function Home() {
  const home = Route.useLoaderData();
  const expenses = createMemo(() => home().totals.filter((t) => t.kind === 'expense'));
  const incomes = createMemo(() => home().totals.filter((t) => t.kind === 'income'));
  const expenseSummary = createMemo(() => formatCurrencySummary(sumByCurrency(expenses())));
  const incomeSummary = createMemo(() => formatCurrencySummary(sumByCurrency(incomes())));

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
            <Button
              data-variant="solid"
              render={(props) => (
                <Link {...props} to="/accounts" class="no-underline">
                  <PlusIcon />
                  Add account
                </Link>
              )}
            />
          }
        >
          <Button
            data-variant="solid"
            render={(props) => (
              <Link
                {...props}
                to="/transactions"
                search={{ period: undefined }}
                class="no-underline"
              >
                <PlusIcon />
                Record transaction
              </Link>
            )}
          />
        </Show>
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <SectionCard title="Cashflow" to="/transactions" id="home-period" class="lg:col-span-7">
          <div class="flex flex-wrap gap-6 text-sm">
            <div class="flex flex-col">
              <span class="text-(--ui-muted-foreground)">Spending</span>
              <span class="text-lg font-semibold tabular-nums">{expenseSummary()}</span>
            </div>
            <div class="flex flex-col">
              <span class="text-(--ui-muted-foreground)">Income</span>
              <span class="text-lg font-semibold tabular-nums">{incomeSummary()}</span>
            </div>
          </div>

          <Tabs defaultValue="expense">
            <TabsList aria-label="Cashflow breakdown">
              <TabsTab value="expense">Spending</TabsTab>
              <TabsTab value="income">Income</TabsTab>
            </TabsList>
            <TabsPanel value="expense">
              <CategoryBreakdown items={expenses()} emptyText="No spending this period." />
            </TabsPanel>
            <TabsPanel value="income">
              <CategoryBreakdown items={incomes()} emptyText="No income this period." />
            </TabsPanel>
          </Tabs>
        </SectionCard>

        <section
          class="min-w-0 flex flex-col gap-4 rounded-lg border border-(--ui-border) p-4 sm:p-5 lg:col-span-5"
          aria-labelledby="home-accounts"
        >
          <div class="flex flex-col gap-1">
            <div class="flex items-center gap-1.5">
              <span class="text-sm text-(--ui-muted-foreground)">Net worth</span>
              <HelpTooltip label="About net worth">
                Account Balances minus Remaining debt, with USD at the latest Exchange rate.
              </HelpTooltip>
            </div>
            <p class="text-2xl font-semibold tabular-nums">
              {home().netWorth === null ? 'Unavailable' : formatMoney(home().netWorth ?? 0, 'IDR')}
            </p>
          </div>

          <Separator />

          <div class="flex items-center justify-between gap-2">
            <h2 id="home-accounts" class="text-base font-semibold">
              Accounts
            </h2>
            <Link to="/accounts" class="text-sm underline underline-offset-4">
              Manage
            </Link>
          </div>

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
            <ul class="flex flex-col gap-2.5 text-sm">
              <For each={home().accounts}>
                {(account) => (
                  <li class="flex items-center gap-3">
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
        </section>
      </div>

      <div class="grid gap-6 md:grid-cols-2">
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
            <ul class="flex flex-col gap-2 text-sm">
              <For each={home().subscriptions}>
                {(subscription) => (
                  <li class="flex items-center justify-between gap-4">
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
