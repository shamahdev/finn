import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type { BillItem, BillStatus, CurrencyTotal } from '../../domain/bills/bills-calendar';
import { formatMoney } from '../../domain/money/amounts';
import { getBillsPage } from '../../presentation/bills/bills.functions';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../../presentation/components/icons';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';

export const Route = createFileRoute('/_app/bills')({
  head: () => ({ meta: [{ title: 'Bills · Finn' }] }),
  validateSearch: (search: { month?: unknown }): { month?: string } =>
    typeof search.month === 'string' && /^\d{4}-\d{2}$/.test(search.month)
      ? { month: search.month }
      : {},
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
      return 'bg-amber-500';
  }
};

function BillRow(props: { bill: BillItem }) {
  const badge = () => statusBadge(props.bill.status);
  const destination = () => (props.bill.kind === 'subscription' ? '/subscriptions' : '/debts');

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
          {formatMoney(props.bill.amount, props.bill.currency)}
        </span>
        <Link
          to={destination()}
          aria-label={`Open ${props.bill.title}`}
          class="inline-flex size-8 items-center justify-center rounded-full text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <ArrowRightIcon class="size-4" />
        </Link>
      </div>
    </li>
  );
}

function BillsPage() {
  const data = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const calendar = () => data().calendar;
  const currentMonthKey = () => data().today.slice(0, 7);
  const [selectedDate, setSelectedDate] = createSignal<string | null>(null);

  createEffect(
    () => calendar().monthKey,
    () => {
      setSelectedDate(null);
    },
  );

  const visibleBills = createMemo(() => {
    const picked = selectedDate();
    if (!picked) {
      return calendar().bills;
    }
    return calendar().bills.filter((b) => b.date === picked);
  });

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Bills"
        subtitle={`Subscriptions and Debt Installments for ${calendar().label}`}
        actions={
          <Toolbar
            aria-label="Month navigation"
            class="flex items-center gap-1 rounded-full border border-(--ui-border) bg-(--ui-surface) p-1"
          >
            <ToolbarButton
              aria-label="Previous month"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void navigate({ search: { month: calendar().prevMonthKey } })}
            >
              <ChevronLeftIcon class="size-4" />
            </ToolbarButton>
            <Show when={calendar().monthKey !== currentMonthKey()}>
              <ToolbarButton
                class="h-8 rounded-full border-0 px-3 text-xs font-semibold"
                onClick={() => void navigate({ search: {} })}
              >
                Today
              </ToolbarButton>
            </Show>
            <ToolbarButton
              aria-label="Next month"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void navigate({ search: { month: calendar().nextMonthKey } })}
            >
              <ChevronRightIcon class="size-4" />
            </ToolbarButton>
          </Toolbar>
        }
      />

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Total this month</span>
          <p class="truncate font-display text-xl font-bold tabular-nums">
            {formatTotals(calendar().summary.totalByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Paid</span>
          <p class="truncate font-display text-xl font-bold text-(--finn-positive) tabular-nums">
            {formatTotals(calendar().summary.paidByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Left to pay</span>
          <p class="truncate font-display text-xl font-bold tabular-nums">
            {formatTotals(calendar().summary.remainingByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Overdue</span>
          <p
            class={`truncate font-display text-xl font-bold tabular-nums ${
              calendar().summary.overdueCount > 0 ? 'text-(--finn-danger)' : ''
            }`}
          >
            {calendar().summary.overdueCount}
          </p>
        </div>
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
              <span class="size-2 rounded-full bg-amber-500" />
              Upcoming
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-(--finn-danger)" />
              Overdue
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
                  onClick={() => setSelectedDate((prev) => (prev === cell.date ? null : cell.date))}
                  aria-label={`${shortDate(cell.date)}, ${cell.bills.length} bills`}
                  aria-pressed={isSelected() ? 'true' : 'false'}
                  class={`flex min-h-14 flex-col items-start justify-between rounded-xl border p-2 text-start transition-colors sm:min-h-18 ${
                    !cell.inMonth
                      ? 'border-transparent bg-transparent text-(--ui-muted-foreground)/35'
                      : isSelected()
                        ? 'border-(--finn-forest) bg-(--finn-accent-soft)/65'
                        : cell.isToday
                          ? 'border-(--finn-forest)/40 bg-(--ui-background)'
                          : 'border-(--ui-border) bg-(--ui-surface) hover:bg-(--ui-muted)/50'
                  }`}
                >
                  <span
                    class={`text-xs tabular-nums ${
                      cell.isToday
                        ? 'inline-flex size-5 items-center justify-center rounded-full bg-(--finn-forest) font-semibold text-white'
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
                            title={`${bill.title}: ${formatMoney(bill.amount, bill.currency)}`}
                            class={`size-1.5 rounded-full sm:size-2 ${dotClass(bill.status)}`}
                          />
                        )}
                      </For>
                      <Show when={cell.bills.length > 4}>
                        <span class="text-[10px] font-medium text-(--ui-muted-foreground)">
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
            {selectedDate()
              ? `Bills on ${shortDate(selectedDate() ?? '')}`
              : `All bills in ${calendar().label}`}
          </h2>
          <Show when={selectedDate() !== null}>
            <Button class="h-8 rounded-full px-3 text-xs" onClick={() => setSelectedDate(null)}>
              Show entire month
            </Button>
          </Show>
        </div>

        <Show
          when={visibleBills().length > 0}
          fallback={
            <EmptyState
              icon={<CalendarIcon class="size-5" />}
              title={selectedDate() ? 'No bills on this date' : 'No bills this month'}
              description="Subscriptions and Debt Installments appear here automatically as they come due."
              action={
                <Show when={!selectedDate()}>
                  <>
                    <Link
                      to="/subscriptions"
                      search={{ new: '1' }}
                      class="inline-flex h-9 items-center rounded-full bg-(--finn-accent-soft) px-4 text-xs font-semibold text-(--finn-forest) no-underline hover:bg-(--finn-accent)"
                    >
                      Add subscription
                    </Link>
                    <Link
                      to="/debts"
                      search={{ new: '1' }}
                      class="inline-flex h-9 items-center rounded-full border border-(--ui-border) bg-(--ui-surface) px-4 text-xs font-semibold text-(--ui-foreground) no-underline hover:bg-(--ui-muted)"
                    >
                      Add debt
                    </Link>
                  </>
                </Show>
              }
            />
          }
        >
          <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={visibleBills()}>{(bill) => <BillRow bill={bill} />}</For>
          </ul>
        </Show>
      </section>
    </div>
  );
}
