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
import { BillRow } from '../../presentation/bills/bill-row';
import { BillsMonthGrid } from '../../presentation/bills/bills-month-grid';
import { DebtsTab } from '../../presentation/bills/debts-tab';
import { SalariesTab } from '../../presentation/bills/salaries-tab';
import { SubscriptionsTab } from '../../presentation/bills/subscriptions-tab';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from '../../presentation/components/icons';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { EmptyState, PageHeader } from '../../presentation/components/ui-primitives';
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
  staticData: { title: 'Bills' },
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

const billGroups: ReadonlyArray<{ title: string; statuses: ReadonlyArray<BillStatus> }> = [
  { title: 'Left to pay', statuses: ['overdue', 'upcoming'] },
  { title: 'Paid', statuses: ['paid'] },
  { title: 'Paused', statuses: ['paused'] },
];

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
    (monthKey) => {
      // Keep a day picked from the edge of the previous month's grid.
      setSelectedDate((prev) => (prev?.startsWith(monthKey) ? prev : null));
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

  // Null while the picked day's month is still loading.
  const filterDate = () => {
    const picked = selectedDate();
    return picked?.startsWith(calendar().monthKey) ? picked : null;
  };

  const visibleBills = createMemo(() => {
    let list = calendar().bills;
    const picked = filterDate();
    if (picked) {
      list = list.filter((b) => b.date === picked);
    }
    if (overdueOnly()) {
      list = list.filter((b) => b.status === 'overdue');
    }
    return list;
  });

  const visibleGroups = createMemo(() =>
    billGroups.flatMap(({ title, statuses }) => {
      const bills = visibleBills().filter((bill) => statuses.includes(bill.status));
      return bills.length > 0 ? [{ title, bills }] : [];
    }),
  );

  const listHeading = () => {
    if (overdueOnly()) {
      return `Overdue bills in ${calendar().label}`;
    }
    const picked = filterDate();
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

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        badge={
          <Show when={tabHelp[activeTab()]}>
            {(help) => <HelpTooltip label={help().label}>{help().text}</HelpTooltip>}
          </Show>
        }
        heading={activeTab() === 'calendar' ? calendar().label : undefined}
        navigation={
          <Show when={activeTab() === 'calendar'}>
            <Toolbar
              aria-label="Month navigation"
              class="flex items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0.5"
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
              <ToolbarButton
                disabled={calendar().monthKey === currentMonthKey()}
                class="h-8 rounded-full border-0 px-2.5 text-xs font-medium"
                onClick={() => void navigate({ search: (prev) => ({ ...prev, month: undefined }) })}
              >
                Today
              </ToolbarButton>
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
          </Show>
        }
        actions={
          <Switch>
            <Match when={activeTab() === 'calendar'}>
              <Button
                data-variant="solid"
                class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
                onClick={() =>
                  void navigate({
                    search: (prev) => ({ ...prev, tab: 'subscriptions', new: '1' }),
                  })
                }
              >
                <PlusIcon class="size-4" />
                Add subscription
              </Button>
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

        <TabsPanel value="calendar" class="pt-5">
          <div class="finn-split">
            <div class="grid grid-cols-2 gap-3">
              <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">
                  Total this month
                </span>
                <p class="money text-base leading-snug wrap-anywhere sm:text-lg">
                  {privacy.mask(formatTotals(calendar().summary.totalByCurrency))}
                </p>
              </div>
              <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">Paid</span>
                <p class="money text-base leading-snug text-(--finn-positive) wrap-anywhere sm:text-lg">
                  {privacy.mask(formatTotals(calendar().summary.paidByCurrency))}
                </p>
              </div>
              <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">Left to pay</span>
                <p class="money text-base leading-snug wrap-anywhere sm:text-lg">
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
                class="finn-card flex h-auto min-w-0 flex-col items-stretch justify-start gap-0.5 px-3.5 py-3 text-start whitespace-normal transition-colors hover:bg-(--ui-surface) enabled:hover:border-(--ui-ring-border) data-disabled:opacity-100 enabled:data-pressed:border-(--finn-danger) data-pressed:bg-(--finn-danger)/5 sm:px-4 sm:py-3.5"
              >
                <span class="flex items-center justify-between gap-1 text-xs font-medium text-(--ui-muted-foreground)">
                  <span>Overdue</span>
                  <Show when={overdueOnly()}>
                    <span class="text-[11px] font-medium text-(--finn-danger)">Filtered</span>
                  </Show>
                </span>
                <p
                  class={`money truncate text-base sm:text-lg ${
                    calendar().summary.overdueCount > 0 ? 'text-(--finn-danger)' : ''
                  }`}
                >
                  {calendar().summary.overdueCount}
                </p>
              </Toggle>
            </div>

            <div class="finn-split-main min-w-0">
              <BillsMonthGrid
                month={calendar().monthKey}
                today={data().bills.today}
                bills={calendar().bills}
                selectedDate={selectedDate()}
                onSelectDate={(next) => {
                  setSelectedDate(next);
                  if (next) {
                    setOverdueOnly(false);
                    document
                      .getElementById('bills-list-heading')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }
                }}
                onMonthChange={(month, fromKeyboard) =>
                  void navigate({
                    search: (prev) => ({ ...prev, month }),
                    // Keys can cross many months, so they do not each add a history entry.
                    replace: fromKeyboard,
                    resetScroll: false,
                  })
                }
              />
            </div>

            <section aria-labelledby="bills-list-heading" class="flex min-w-0 flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 id="bills-list-heading" class="text-base font-semibold">
                  {listHeading()}
                </h2>
                <Show when={filterDate() !== null || overdueOnly()}>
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
                        : filterDate()
                          ? 'No bills on this date'
                          : 'No bills this month'
                    }
                    description="Subscriptions and scheduled bills appear here automatically as they come due."
                    action={
                      <div class="flex flex-wrap justify-center gap-2">
                        <Show when={filterDate() !== null || overdueOnly()}>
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
                <For each={visibleGroups()}>
                  {(group) => (
                    <div class="flex flex-col gap-2">
                      <h3 class="px-1 text-xs font-medium text-(--ui-muted-foreground)">
                        {group.title}
                      </h3>
                      <ul class="finn-card flex flex-col divide-y divide-(--ui-border) overflow-hidden">
                        <For each={group.bills}>
                          {(bill) => (
                            <BillRow bill={bill} onManage={() => manageFromCalendar(bill)} />
                          )}
                        </For>
                      </ul>
                    </div>
                  )}
                </For>
              </Show>
            </section>
          </div>
        </TabsPanel>

        <TabsPanel value="subscriptions" class="pt-5">
          <SubscriptionsTab page={() => data().subscriptions} vm={subscriptionsVm} />
        </TabsPanel>

        <TabsPanel value="debts" class="pt-5">
          <DebtsTab page={() => data().debts} vm={debtsVm} />
        </TabsPanel>

        <TabsPanel value="salaries" class="pt-5">
          <SalariesTab page={() => data().salaries} vm={salariesVm} />
        </TabsPanel>
      </Tabs>
    </div>
  );
}
