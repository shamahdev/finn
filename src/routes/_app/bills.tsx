import { createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { Toggle } from '@ui-sdk/solid/toggle';
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Match, Show, Switch, createEffect, createMemo, createSignal } from 'solid-js';

import type { BillItem, BillStatus, CurrencyTotal } from '../../domain/bills/bills-calendar';
import { formatMoney } from '../../domain/money/amounts';
import { useActionSheets } from '../../presentation/actions/action-sheets-context';
import { getBillsPage } from '../../presentation/bills/bills.functions';
import { DebtsTab } from '../../presentation/bills/debts-tab';
import { SalariesTab } from '../../presentation/bills/salaries-tab';
import { SubscriptionsTab } from '../../presentation/bills/subscriptions-tab';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from '../../presentation/components/icons';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';
import { createDebtsViewModel } from '../../presentation/debts/debts.view-model';
import { createSalariesViewModel } from '../../presentation/salaries/salaries.view-model';
import { createSubscriptionsViewModel } from '../../presentation/subscriptions/subscriptions.view-model';

type BillsTab = 'calendar' | 'subscriptions' | 'debts' | 'salaries';

type BillsSearch = {
  tab?: BillsTab;
  month?: string;
  new?: '1';
};

function parseBillsTab(value: unknown): BillsTab | undefined {
  return value === 'calendar' ||
    value === 'subscriptions' ||
    value === 'debts' ||
    value === 'salaries'
    ? value
    : undefined;
}

export const Route = createFileRoute('/_app/bills')({
  head: () => ({ meta: [{ title: 'Bills · Finn' }] }),
  validateSearch: (search: { tab?: unknown; month?: unknown; new?: unknown }): BillsSearch => {
    const result: BillsSearch = {};
    const tab = parseBillsTab(search.tab);
    if (tab) {
      result.tab = tab;
    }
    if (typeof search.month === 'string' && /^\d{4}-\d{2}$/.test(search.month)) {
      result.month = search.month;
    }
    if (search.new === '1' || search.new === true) {
      result.new = '1';
    }
    return result;
  },
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: ({ deps }) => getBillsPage({ data: { month: deps.month } }),
  component: BillsPage,
});

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const formatTotals = (entries: ReadonlyArray<CurrencyTotal>) =>
  entries.length === 0
    ? formatMoney(0, 'IDR')
    : entries.map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const tabHelp: Partial<Record<BillsTab, { label: string; text: string }>> = {
  subscriptions: {
    label: 'About subscriptions',
    text: 'Recorded as an Expense on each due date at midnight in Jakarta.',
  },
  debts: {
    label: 'About debts',
    text: 'Installments are not posted automatically. Paying one records an Expense in Debt Payment.',
  },
  salaries: {
    label: 'About salaries',
    text: 'Recorded as an Income in Salary on each Payday at midnight in Jakarta.',
  },
};

const statusBadge = (status: BillStatus) => {
  switch (status) {
    case 'paid':
      return { label: 'Paid', tone: 'positive' as const };
    case 'overdue':
      return { label: 'Overdue', tone: 'danger' as const };
    case 'paused':
      return { label: 'Paused', tone: 'neutral' as const };
    case 'upcoming':
      return { label: 'Upcoming', tone: 'warning' as const };
  }
};

const dotClass = (status: BillStatus) => {
  switch (status) {
    case 'paid':
      return 'bg-(--finn-positive)';
    case 'overdue':
      return 'bg-(--finn-danger)';
    case 'paused':
      return 'bg-(--ui-muted-foreground)/40';
    case 'upcoming':
      return 'bg-(--finn-warning-indicator)';
  }
};

function BillRow(props: { bill: BillItem; onManage: () => void }) {
  const privacy = usePrivacy();
  const badge = () => statusBadge(props.bill.status);

  return (
    <li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-(--ui-background)/70">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="truncate text-sm font-semibold">{props.bill.title}</span>
          <StatusPill tone={badge().tone}>{badge().label}</StatusPill>
        </div>
        <span class="text-xs text-(--ui-muted-foreground)">
          {shortDate(props.bill.date)} · {props.bill.subtitle}
        </span>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-sm font-semibold tabular-nums">
          {privacy.money(props.bill.amount, props.bill.currency)}
        </span>
        <button
          type="button"
          aria-label={`Manage ${props.bill.title}`}
          onClick={() => props.onManage()}
          class="inline-flex size-8 items-center justify-center rounded-full text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <ArrowRightIcon class="size-4" />
        </button>
      </div>
    </li>
  );
}

function BillsPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const actions = useActionSheets();
  const privacy = usePrivacy();

  const activeTab = (): BillsTab => search().tab ?? 'calendar';
  const calendar = () => data().bills.calendar;
  const currentMonthKey = () => data().bills.today.slice(0, 7);
  const [selectedDate, setSelectedDate] = createSignal<string | null>(null);
  const [overdueOnly, setOverdueOnly] = createSignal(false);

  const subscriptionsVm = createSubscriptionsViewModel(() => data().subscriptions);
  const debtsVm = createDebtsViewModel(() => data().debts);
  const salariesVm = createSalariesViewModel(() => data().salaries);

  createEffect(
    () => calendar().monthKey,
    () => {
      setSelectedDate(null);
      setOverdueOnly(false);
    },
  );

  createEffect(
    () => [activeTab(), search().new] as const,
    ([tab, requested]) => {
      if (requested !== '1') {
        return;
      }
      if (tab === 'subscriptions') {
        subscriptionsVm.openNew();
        void navigate({ search: (prev) => ({ ...prev, new: undefined }), replace: true });
      } else if (tab === 'debts') {
        debtsVm.openAdd();
        void navigate({ search: (prev) => ({ ...prev, new: undefined }), replace: true });
      } else if (tab === 'salaries') {
        salariesVm.openNew();
        void navigate({ search: (prev) => ({ ...prev, new: undefined }), replace: true });
      }
    },
  );

  const visibleBills = createMemo(() => {
    let list = calendar().bills;
    const picked = selectedDate();
    if (picked) {
      list = list.filter((b) => b.date === picked);
    }
    if (overdueOnly()) {
      list = list.filter((b) => b.status === 'overdue');
    }
    return list;
  });

  const listHeading = () => {
    if (overdueOnly()) {
      return `Overdue bills in ${calendar().label}`;
    }
    const picked = selectedDate();
    return picked ? `Bills on ${shortDate(picked)}` : `All bills in ${calendar().label}`;
  };

  const manageFromCalendar = (bill: BillItem) => {
    if (bill.kind === 'installment') {
      void navigate({ search: (prev) => ({ ...prev, tab: 'debts' }), replace: true });
      return;
    }
    const match = data().subscriptions.subscriptions.find((sub) => sub.name === bill.title);
    void navigate({
      search: (prev) => ({ ...prev, tab: 'subscriptions' }),
      replace: true,
    });
    if (match) {
      subscriptionsVm.openEdit(match);
    }
  };

  const subtitle = () => {
    switch (activeTab()) {
      case 'calendar':
        return `Upcoming bills and due dates for ${calendar().label}.`;
      case 'subscriptions':
        return 'Recurring expenses posted automatically on each due date.';
      case 'debts':
        return 'Loans, paylater plans, and the Installments left on each.';
      case 'salaries':
        return 'Scheduled take-home pay posted automatically on each Payday.';
    }
  };

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Bills & recurring"
        badge={
          <Show when={tabHelp[activeTab()]}>
            {(help) => <HelpTooltip label={help().label}>{help().text}</HelpTooltip>}
          </Show>
        }
        subtitle={subtitle()}
        actions={
          <Switch>
            <Match when={activeTab() === 'calendar'}>
              <div class="flex flex-wrap items-center gap-2">
                <Toolbar
                  aria-label="Month navigation"
                  class="flex h-9 items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0.5"
                >
                  <ToolbarButton
                    aria-label="Previous month"
                    class="size-8 rounded-full border-0 p-0"
                    onClick={() =>
                      void navigate({
                        search: (prev) => ({ ...prev, month: calendar().prevMonthKey }),
                      })
                    }
                  >
                    <ChevronLeftIcon class="size-4" />
                  </ToolbarButton>
                  <Show when={calendar().monthKey !== currentMonthKey()}>
                    <ToolbarButton
                      class="h-8 rounded-full border-0 px-2.5 text-xs font-medium"
                      onClick={() =>
                        void navigate({ search: (prev) => ({ ...prev, month: undefined }) })
                      }
                    >
                      Today
                    </ToolbarButton>
                  </Show>
                  <ToolbarButton
                    aria-label="Next month"
                    class="size-8 rounded-full border-0 p-0"
                    onClick={() =>
                      void navigate({
                        search: (prev) => ({ ...prev, month: calendar().nextMonthKey }),
                      })
                    }
                  >
                    <ChevronRightIcon class="size-4" />
                  </ToolbarButton>
                </Toolbar>
                <Button
                  data-variant="solid"
                  class="h-9 rounded-full px-4 text-sm"
                  onClick={() =>
                    void navigate({
                      search: (prev) => ({ ...prev, tab: 'subscriptions', new: '1' }),
                    })
                  }
                >
                  <PlusIcon class="size-4" />
                  Add subscription
                </Button>
              </div>
            </Match>
            <Match when={activeTab() === 'subscriptions'}>
              <Button
                data-variant="solid"
                onClick={() => subscriptionsVm.openNew()}
                class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
              >
                <PlusIcon class="size-4" />
                Add subscription
              </Button>
            </Match>
            <Match when={activeTab() === 'debts'}>
              <Button
                data-variant="solid"
                onClick={() => debtsVm.openAdd()}
                class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
              >
                <PlusIcon class="size-4" />
                Add debt
              </Button>
            </Match>
            <Match when={activeTab() === 'salaries'}>
              <Button
                data-variant="solid"
                onClick={() => salariesVm.openNew()}
                class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
              >
                <PlusIcon class="size-4" />
                Add salary
              </Button>
            </Match>
          </Switch>
        }
      />

      <Tabs
        value={activeTab()}
        onValueChange={(value) => {
          const next = parseBillsTab(value);
          if (next && next !== activeTab()) {
            void navigate({
              search: (prev) => ({
                ...prev,
                tab: next === 'calendar' ? undefined : next,
                new: undefined,
              }),
              replace: true,
            });
          }
        }}
      >
        <TabsList aria-label="Bills sections" class="overflow-x-auto">
          <TabsTab value="calendar">Calendar</TabsTab>
          <TabsTab value="subscriptions">
            Subscriptions ({data().subscriptions.subscriptions.length})
          </TabsTab>
          <TabsTab value="debts">Debts ({data().debts.view.debts.length})</TabsTab>
          <TabsTab value="salaries">Salaries ({data().salaries.salaries.length})</TabsTab>
        </TabsList>

        <TabsPanel value="calendar" class="pt-6">
          <div class="flex flex-col gap-6">
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">
                  Total this month
                </span>
                <p class="truncate text-lg font-semibold tabular-nums">
                  {privacy.mask(formatTotals(calendar().summary.totalByCurrency))}
                </p>
              </div>
              <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">Paid</span>
                <p class="truncate text-lg font-semibold text-(--finn-positive) tabular-nums">
                  {privacy.mask(formatTotals(calendar().summary.paidByCurrency))}
                </p>
              </div>
              <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">Left to pay</span>
                <p class="truncate text-lg font-semibold tabular-nums">
                  {privacy.mask(formatTotals(calendar().summary.remainingByCurrency))}
                </p>
              </div>
              <Toggle
                disabled={calendar().summary.overdueCount === 0}
                pressed={overdueOnly()}
                onPressedChange={(next) => {
                  setOverdueOnly(next);
                  setSelectedDate(null);
                }}
                class="flex h-auto flex-col items-stretch justify-start gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 text-start whitespace-normal shadow-2xs transition-colors hover:bg-(--ui-surface) enabled:hover:border-(--ui-ring-border) data-disabled:opacity-100 enabled:data-pressed:border-(--finn-danger) data-pressed:bg-(--finn-danger)/5"
              >
                <span class="text-xs font-medium text-(--ui-muted-foreground)">
                  Overdue
                  <Show when={overdueOnly()}>
                    <span aria-hidden="true"> (filtered)</span>
                  </Show>
                </span>
                <p
                  class={`truncate text-lg font-semibold tabular-nums ${
                    calendar().summary.overdueCount > 0 ? 'text-(--finn-danger)' : ''
                  }`}
                >
                  {calendar().summary.overdueCount}
                </p>
              </Toggle>
            </div>

            <section
              aria-labelledby="bills-calendar-heading"
              class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 id="bills-calendar-heading" class="text-base font-semibold">
                  {calendar().label}
                </h2>
                <div class="flex flex-wrap items-center gap-3 text-xs text-(--ui-muted-foreground)">
                  <span class="inline-flex items-center gap-1.5">
                    <span class="size-2 rounded-full bg-(--finn-positive)" />
                    Paid
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="size-2 rounded-full bg-(--finn-warning-indicator)" />
                    Upcoming
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="size-2 rounded-full bg-(--finn-danger)" />
                    Overdue
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="size-2 rounded-full bg-(--ui-muted-foreground)/40" />
                    Paused
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-(--ui-muted-foreground)">
                <For each={weekdays}>{(day) => <div class="py-1">{day}</div>}</For>
              </div>

              <div class="grid grid-cols-7 gap-1.5">
                <For each={calendar().cells}>
                  {(cell) => {
                    const isSelected = () => selectedDate() === cell.date;
                    return (
                      <button
                        type="button"
                        disabled={!cell.inMonth}
                        onClick={() => {
                          const next = selectedDate() === cell.date ? null : cell.date;
                          setSelectedDate(next);
                          if (next) {
                            setOverdueOnly(false);
                            document
                              .getElementById('bills-list-heading')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          }
                        }}
                        aria-label={`${shortDate(cell.date)}, ${cell.bills.length === 1 ? '1 bill' : `${cell.bills.length} bills`}`}
                        aria-pressed={isSelected() ? 'true' : 'false'}
                        class={`flex min-h-14 flex-col items-start justify-between rounded-xl border p-2 text-start transition-colors sm:min-h-18 ${
                          !cell.inMonth
                            ? 'border-transparent bg-transparent text-(--ui-muted-foreground)/35'
                            : isSelected()
                              ? 'border-(--ui-foreground) bg-(--ui-muted)/70'
                              : cell.isToday
                                ? 'border-(--ui-ring-border) bg-(--ui-background)'
                                : 'border-(--ui-border) bg-(--ui-surface) hover:bg-(--ui-muted)/50'
                        }`}
                      >
                        <span
                          class={`text-xs tabular-nums ${
                            cell.isToday
                              ? 'inline-flex size-5 items-center justify-center rounded-full bg-(--ui-primary) font-semibold text-(--ui-primary-foreground)'
                              : 'font-medium'
                          }`}
                        >
                          {cell.dayOfMonth}
                        </span>
                        <Show when={cell.bills.length > 0}>
                          <div class="flex flex-wrap items-center gap-1">
                            <For each={cell.bills.slice(0, 4)}>
                              {(bill) => (
                                <span
                                  title={`${bill.title}: ${privacy.money(bill.amount, bill.currency)}`}
                                  class={`size-1.5 rounded-full sm:size-2 ${dotClass(bill.status)}`}
                                />
                              )}
                            </For>
                            <Show when={cell.bills.length > 4}>
                              <span class="text-xs font-medium text-(--ui-muted-foreground)">
                                +{cell.bills.length - 4}
                              </span>
                            </Show>
                          </div>
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </div>
            </section>

            <section aria-labelledby="bills-list-heading" class="flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 id="bills-list-heading" class="text-base font-semibold">
                  {listHeading()}
                </h2>
                <Show when={selectedDate() !== null || overdueOnly()}>
                  <Button
                    class="h-8 rounded-full px-3 text-xs"
                    onClick={() => {
                      setSelectedDate(null);
                      setOverdueOnly(false);
                    }}
                  >
                    Show entire month
                  </Button>
                </Show>
              </div>

              <Show
                when={visibleBills().length > 0}
                fallback={
                  <EmptyState
                    icon={<CalendarIcon class="size-5" />}
                    title={
                      overdueOnly()
                        ? 'No overdue bills this month'
                        : selectedDate()
                          ? 'No bills on this date'
                          : 'No bills this month'
                    }
                    description="Subscriptions and scheduled bills appear here automatically as they come due."
                    action={
                      <div class="flex flex-wrap justify-center gap-2">
                        <Show when={selectedDate() !== null || overdueOnly()}>
                          <Button
                            class="h-9 rounded-full px-4"
                            onClick={() => {
                              setSelectedDate(null);
                              setOverdueOnly(false);
                            }}
                          >
                            Show entire month
                          </Button>
                        </Show>
                        <Button
                          data-variant="solid"
                          class="h-9 rounded-full px-4"
                          onClick={() => actions.openAddSubscription()}
                        >
                          <PlusIcon class="size-4" />
                          Add subscription
                        </Button>
                      </div>
                    }
                  />
                }
              >
                <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
                  <For each={visibleBills()}>
                    {(bill) => <BillRow bill={bill} onManage={() => manageFromCalendar(bill)} />}
                  </For>
                </ul>
              </Show>
            </section>
          </div>
        </TabsPanel>

        <TabsPanel value="subscriptions" class="pt-6">
          <SubscriptionsTab page={() => data().subscriptions} vm={subscriptionsVm} />
        </TabsPanel>

        <TabsPanel value="debts" class="pt-6">
          <DebtsTab page={() => data().debts} vm={debtsVm} />
        </TabsPanel>

        <TabsPanel value="salaries" class="pt-6">
          <SalariesTab page={() => data().salaries} vm={salariesVm} />
        </TabsPanel>
      </Tabs>
    </div>
  );
}
