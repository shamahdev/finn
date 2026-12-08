import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Toolbar } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type { BillItem, BillStatus, CurrencyTotal } from '../../domain/bills/bills-calendar';
import { formatMoney } from '../../domain/money/amounts';
import { getBillsPage } from '../../presentation/bills/bills.functions';
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../../presentation/components/icons';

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
      return { label: 'Paid', class: 'bg-emerald-600/10 text-emerald-700' };
    case 'overdue':
      return { label: 'Overdue', class: 'bg-(--ui-destructive)/12 text-(--ui-destructive)' };
    case 'paused':
      return { label: 'Paused', class: 'bg-(--ui-muted) text-(--ui-muted-foreground)' };
    case 'upcoming':
      return { label: 'Upcoming', class: 'bg-amber-500/12 text-amber-700' };
  }
};

const dotClass = (status: BillStatus) => {
  switch (status) {
    case 'paid':
      return 'bg-emerald-600';
    case 'overdue':
      return 'bg-(--ui-destructive)';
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
    <li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="truncate text-sm font-medium">{props.bill.title}</span>
          <span class={`rounded px-1.5 py-0.5 text-[11px] font-medium ${badge().class}`}>
            {badge().label}
          </span>
        </div>
        <span class="text-xs text-(--ui-muted-foreground)">
          {shortDate(props.bill.date)} · {props.bill.subtitle}
        </span>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-sm font-medium tabular-nums">
          {formatMoney(props.bill.amount, props.bill.currency)}
        </span>
        <Link
          to={destination()}
          aria-label={`Open ${props.bill.title}`}
          class="inline-flex items-center rounded-md p-1 text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <ArrowRightIcon class="size-3.5" />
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
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-semibold">Bills</h1>
          <p class="text-sm text-(--ui-muted-foreground)">
            Subscriptions and Debt Installments for {calendar().label}
          </p>
        </div>
        <div class="flex items-center gap-2">
          <Toolbar aria-label="Month navigation" class="flex items-center gap-1">
            <Button
              aria-label="Previous month"
              onClick={() => void navigate({ search: { month: calendar().prevMonthKey } })}
            >
              <ChevronLeftIcon />
            </Button>
            <Show when={calendar().monthKey !== currentMonthKey()}>
              <Button onClick={() => void navigate({ search: {} })}>Today</Button>
            </Show>
            <Button
              aria-label="Next month"
              onClick={() => void navigate({ search: { month: calendar().nextMonthKey } })}
            >
              <ChevronRightIcon />
            </Button>
          </Toolbar>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Total this month</span>
          <p class="truncate text-xl font-semibold tabular-nums">
            {formatTotals(calendar().summary.totalByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Paid</span>
          <p class="truncate text-xl font-semibold text-emerald-700 tabular-nums">
            {formatTotals(calendar().summary.paidByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Left to pay</span>
          <p class="truncate text-xl font-semibold tabular-nums">
            {formatTotals(calendar().summary.remainingByCurrency)}
          </p>
        </div>
        <div class="flex flex-col gap-1 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Overdue</span>
          <p
            class={`truncate text-xl font-semibold tabular-nums ${
              calendar().summary.overdueCount > 0 ? 'text-(--ui-destructive)' : ''
            }`}
          >
            {calendar().summary.overdueCount}
          </p>
        </div>
      </div>

      <section
        aria-labelledby="bills-calendar-heading"
        class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs sm:p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="bills-calendar-heading" class="text-sm font-semibold">
            {calendar().label}
          </h2>
          <div class="flex flex-wrap items-center gap-3 text-xs text-(--ui-muted-foreground)">
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-emerald-600" />
              Paid
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-amber-500" />
              Upcoming
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-(--ui-destructive)" />
              Overdue
            </span>
          </div>
        </div>

        <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-(--ui-muted-foreground)">
          <For each={weekdays}>{(day) => <div class="py-1">{day}</div>}</For>
        </div>

        <div class="grid grid-cols-7 gap-1">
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
                  class={`flex min-h-14 flex-col items-start justify-between rounded-lg border p-1.5 text-start transition-colors sm:min-h-18 sm:p-2 ${
                    !cell.inMonth
                      ? 'border-transparent bg-transparent text-(--ui-muted-foreground)/35'
                      : isSelected()
                        ? 'border-(--ui-foreground) bg-(--ui-muted)/70'
                        : cell.isToday
                          ? 'border-(--ui-ring-border) bg-(--ui-background)'
                          : 'border-(--ui-border) bg-(--ui-surface) hover:bg-(--ui-muted)/40'
                  }`}
                >
                  <span
                    class={`text-xs tabular-nums ${
                      cell.isToday ? 'font-semibold text-(--ui-foreground)' : ''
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
                        <span class="text-[10px] text-(--ui-muted-foreground)">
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
          <h2 id="bills-list-heading" class="text-sm font-semibold">
            {selectedDate()
              ? `Bills on ${shortDate(selectedDate() ?? '')}`
              : `All bills in ${calendar().label}`}
          </h2>
          <Show when={selectedDate() !== null}>
            <Button class="h-7 px-2.5 text-xs" onClick={() => setSelectedDate(null)}>
              Show entire month
            </Button>
          </Show>
        </div>

        <Show
          when={visibleBills().length > 0}
          fallback={
            <div class="rounded-xl border border-(--ui-border) bg-(--ui-surface) p-6 text-center text-sm text-(--ui-muted-foreground) shadow-2xs">
              {selectedDate()
                ? 'No bills due on this date.'
                : 'No Subscriptions or Debt Installments due this month.'}
            </div>
          }
        >
          <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={visibleBills()}>{(bill) => <BillRow bill={bill} />}</For>
          </ul>
        </Show>
      </section>
    </div>
  );
}
