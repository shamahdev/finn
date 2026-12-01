import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { For, Show } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import { periodLabel } from '../../domain/period/period';
import { AccountBadge } from '../../presentation/components/account-badge';
import { FormMessage } from '../../presentation/components/form-message';
import { LogOutIcon } from '../../presentation/components/icons';
import { getHome } from '../../presentation/home/home.functions';
import { createHomeViewModel } from '../../presentation/home/home.view-model';

export const Route = createFileRoute('/_app/')({
  head: () => ({ meta: [{ title: 'Finn' }] }),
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

function Card(props: ParentProps<{ title: string; to: string; id: string }>) {
  return (
    <section
      class="flex flex-col gap-2 rounded-lg border border-(--ui-border) p-4"
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between">
        <h2 id={props.id} class="font-semibold">
          {props.title}
        </h2>
        <Link to={props.to} class="text-sm underline underline-offset-4">
          Details
        </Link>
      </div>
      {props.children}
    </section>
  );
}

function Totals(props: {
  items: ReadonlyArray<{
    categoryId: string;
    name: string;
    total: number;
    currency: 'IDR' | 'USD';
  }>;
}) {
  return (
    <Show
      when={props.items.length > 0}
      fallback={<p class="text-sm text-(--ui-muted-foreground)">Nothing yet.</p>}
    >
      <ul class="flex flex-col gap-1 text-sm">
        <For each={props.items}>
          {(item) => (
            <li class="flex justify-between gap-4">
              <span>{item.name}</span>
              <span class="tabular-nums">{formatMoney(item.total, item.currency)}</span>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}

function Home() {
  const context = Route.useRouteContext();
  const home = Route.useLoaderData();
  const vm = createHomeViewModel();

  return (
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h1 class="text-2xl font-semibold">Hi, {context().user.name}</h1>
        <Button disabled={vm.pending()} onClick={() => vm.signOut()}>
          <LogOutIcon />
          Sign out
        </Button>
      </div>
      <FormMessage error={vm.error()} />

      <div class="grid gap-4 sm:grid-cols-2">
        <Card title={`${periodLabel(home().period)} Period`} to="/transactions" id="home-period">
          <h3 class="text-sm text-(--ui-muted-foreground)">Income</h3>
          <Totals items={home().totals.filter((t) => t.kind === 'income')} />
          <h3 class="text-sm text-(--ui-muted-foreground)">Spending</h3>
          <Totals items={home().totals.filter((t) => t.kind === 'expense')} />
        </Card>

        <Card title="Accounts" to="/accounts" id="home-accounts">
          <Show
            when={home().accounts.length > 0}
            fallback={<p class="text-sm text-(--ui-muted-foreground)">No Accounts yet.</p>}
          >
            <ul class="flex flex-col gap-2 text-sm">
              <For each={home().accounts}>
                {(account) => (
                  <li class="flex items-center gap-2">
                    <AccountBadge
                      preset={account.preset}
                      icon={account.icon}
                      color={account.color}
                    />
                    <span class="flex-1">{account.name}</span>
                    <span class="tabular-nums">
                      {formatMoney(account.balance, account.currency)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
          <p class="flex justify-between border-t border-(--ui-border) pt-2 font-semibold">
            <span>Net worth</span>
            <span class="tabular-nums">
              {home().netWorth === null ? 'unknown' : formatMoney(home().netWorth ?? 0, 'IDR')}
            </span>
          </p>
        </Card>

        <Card title="Upcoming Paydays" to="/debts" id="home-paydays">
          <Show
            when={home().nextPaydays.length > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">
                Add a Salary to see Paydays and the Installments each one funds.
              </p>
            }
          >
            <ul class="flex flex-col gap-1 text-sm">
              <For each={home().nextPaydays}>
                {(payday) => (
                  <li class="flex justify-between gap-4">
                    <span>{payday.name}</span>
                    <span>{shortDate(payday.date)}</span>
                  </li>
                )}
              </For>
            </ul>
            <For each={home().paydayGroups}>
              {(group) => (
                <div class="flex flex-col gap-1 text-sm">
                  <h3 class="text-(--ui-muted-foreground)">{group.label} funds</h3>
                  <ul>
                    <For each={group.items}>
                      {(item) => (
                        <li class="flex justify-between gap-4">
                          <span>
                            {item.debtName}, due {shortDate(item.dueDate)}
                            <Show when={item.overdue}>
                              <strong class="ms-2 text-(--ui-destructive)">Overdue</strong>
                            </Show>
                          </span>
                          <span class="tabular-nums">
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
        </Card>

        <Card title="Upcoming Subscriptions" to="/subscriptions" id="home-subscriptions">
          <Show
            when={home().subscriptions.length > 0}
            fallback={<p class="text-sm text-(--ui-muted-foreground)">No Subscriptions due.</p>}
          >
            <ul class="flex flex-col gap-1 text-sm">
              <For each={home().subscriptions}>
                {(subscription) => (
                  <li class="flex justify-between gap-4">
                    <span>
                      {subscription.name}, {shortDate(subscription.nextDue ?? '')}
                    </span>
                    <span class="tabular-nums">
                      {formatMoney(subscription.charge, subscription.currency)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Card>
      </div>
    </div>
  );
}
