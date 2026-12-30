import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/solid/calendar';
import { For, Show, createMemo, createSignal } from 'solid-js';

import type { BillItem, BillStatus } from '../../domain/bills/bills-calendar';
import { usePrivacy } from '../components/privacy-context';

const maxDots = 4;

const legend = [
  ['paid', 'Paid'],
  ['upcoming', 'Upcoming'],
  ['overdue', 'Overdue'],
  ['paused', 'Paused'],
] as const satisfies ReadonlyArray<readonly [BillStatus, string]>;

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

const dayClass = (state: { selected: boolean; today: boolean; outside: boolean }) => {
  const base =
    'h-14 rounded-lg border p-1 text-start align-top no-underline transition-colors sm:h-18 sm:rounded-xl sm:p-2';
  if (state.selected) {
    return `${base} border-(--ui-foreground) bg-(--ui-muted)/70 text-(--ui-foreground)`;
  }
  if (state.outside) {
    return `${base} cursor-pointer border-transparent bg-transparent text-(--ui-muted-foreground)/70 hover:bg-(--ui-muted)/50`;
  }
  return state.today
    ? `${base} border-(--ui-ring-border) bg-(--ui-background)`
    : `${base} border-(--ui-border) bg-(--ui-surface) hover:bg-(--ui-muted)/50`;
};

const fullDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function BillsMonthGrid(props: {
  month: string;
  today: string;
  bills: ReadonlyArray<BillItem>;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  onMonthChange: (month: string, fromKeyboard: boolean) => void;
}) {
  const privacy = usePrivacy();
  // Shows the new month at once, then follows the loader when it catches up.
  const [month, setMonth] = createSignal(() => props.month);

  const billsByDate = createMemo(() => {
    const byDate = new Map<string, Array<BillItem>>();
    for (const bill of props.bills) {
      const list = byDate.get(bill.date) ?? [];
      list.push(bill);
      byDate.set(bill.date, list);
    }
    return byDate;
  });

  const dayLabel = (date: string) => {
    // Bills are loaded for one month, so a day outside it has no count to give.
    if (!date.startsWith(props.month)) {
      return fullDate(date);
    }
    const count = billsByDate().get(date)?.length ?? 0;
    return `${fullDate(date)}, ${count === 1 ? '1 bill' : `${count} bills`}`;
  };

  return (
    <section aria-label="Bills calendar" class="finn-card p-2 pt-3 sm:p-5">
      <Calendar
        locale="en-GB"
        weekStartsOn={1}
        fixedWeeks
        today={props.today}
        month={month()}
        onMonthChange={(next, details) => {
          setMonth(next);
          props.onMonthChange(next, details.reason === 'list-navigation');
        }}
        deselectable
        value={props.selectedDate}
        onValueChange={(next) => props.onSelectDate(typeof next === 'string' ? next : null)}
        class="flex flex-col items-stretch gap-3 rounded-none border-0 bg-transparent p-0"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 px-1 sm:px-0">
          <CalendarHeading class="text-start text-base font-semibold" />
          <div class="flex flex-wrap items-center gap-3 text-xs text-(--ui-muted-foreground)">
            <For each={legend}>
              {([status, label]) => (
                <span class="inline-flex items-center gap-1.5">
                  <span class={`size-2 rounded-full ${dotClass(status)}`} />
                  {label}
                </span>
              )}
            </For>
          </div>
        </div>

        {/* The negative margin hides the table's outer border spacing. */}
        <div class="-m-1 sm:-m-1.5">
          <CalendarGrid class="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5">
            <CalendarWeekdays>
              {(index) => <CalendarWeekday index={index} class="w-auto text-xs font-medium" />}
            </CalendarWeekdays>
            <CalendarWeeks>
              {(cell) => (
                <CalendarDay value={cell.date} aria-label={dayLabel(cell.date)} class={dayClass}>
                  {(state) => {
                    const bills = () =>
                      state.outside ? [] : (billsByDate().get(state.date) ?? []);
                    return (
                      <div class="flex h-full flex-col items-start justify-between">
                        <span
                          class={`flex h-6 min-w-6 items-center text-sm tabular-nums ${
                            state.today
                              ? 'justify-center rounded-full bg-(--ui-primary) font-semibold text-(--ui-primary-foreground)'
                              : 'font-medium'
                          }`}
                        >
                          {state.label}
                        </span>
                        <Show when={bills().length > 0}>
                          <div class="flex flex-wrap items-center gap-0.5 sm:gap-1">
                            <For each={bills().slice(0, maxDots)}>
                              {(bill) => (
                                <span
                                  title={`${bill.title}: ${privacy.money(bill.amount, bill.currency)}`}
                                  class={`size-2 rounded-full ${dotClass(bill.status)}`}
                                />
                              )}
                            </For>
                            <Show when={bills().length > maxDots}>
                              <span class="text-[10px] leading-none font-medium text-(--ui-muted-foreground) sm:text-xs">
                                +{bills().length - maxDots}
                              </span>
                            </Show>
                          </div>
                        </Show>
                      </div>
                    );
                  }}
                </CalendarDay>
              )}
            </CalendarWeeks>
          </CalendarGrid>
        </div>
      </Calendar>
    </section>
  );
}
