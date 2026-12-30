import { Button } from '@ui-sdk/solid/button';
import { For, Show, createMemo } from 'solid-js';

import { dragDays } from '../../domain/transaction/day-selection';
import type { TransactionView } from './transactions.view-model';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const legend = [
  ['expense', 'Expense', 'bg-(--ui-foreground)'],
  ['income', 'Income', 'bg-(--finn-positive)'],
  ['other', 'Other', 'bg-(--ui-muted-foreground)/40'],
] as const;

type DotKind = (typeof legend)[number][0];

const dotKindOf = (transaction: TransactionView): DotKind =>
  transaction.kind === 'expense' || transaction.kind === 'income' ? transaction.kind : 'other';

// 1 for Monday to 7 for Sunday, as CSS grid columns count.
const weekdayColumn = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

const fullDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

const dayCount = (count: number) => (count === 1 ? '1 day' : `${count} days`);

// The pointer is captured while dragging, so the day comes from its position.
const dayUnder = (event: PointerEvent) =>
  document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-day]')
    ?.dataset.day;

// The days of one Period. Dragging picks a run of days, and a tap picks one, so
// that one Expense or Income can be recorded on all of them.
export function TransactionsCalendar(props: {
  days: ReadonlyArray<{ readonly date: string; readonly dayOfMonth: number }>;
  transactions: ReadonlyArray<TransactionView>;
  today: string;
  picked: ReadonlyArray<string>;
  onPick: (days: ReadonlyArray<string>) => void;
  onRecord: () => void;
}) {
  let drag: {
    pointer: number;
    base: ReadonlyArray<string>;
    anchor: string;
    current: string;
  } | null = null;

  const byDate = createMemo(() => {
    const map = new Map<string, { count: number; kinds: Set<DotKind> }>();
    for (const transaction of props.transactions) {
      const day = map.get(transaction.date) ?? { count: 0, kinds: new Set<DotKind>() };
      day.count += 1;
      day.kinds.add(dotKindOf(transaction));
      map.set(transaction.date, day);
    }
    return map;
  });
  const picked = createMemo(() => new Set(props.picked));

  const start = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    const day = dayUnder(event);
    if (!event.isPrimary || event.button !== 0 || !day) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, base: props.picked, anchor: day, current: day };
  };

  const move = (event: PointerEvent) => {
    const day = dayUnder(event);
    if (drag?.pointer !== event.pointerId || !day || day === drag.current) {
      return;
    }
    drag.current = day;
    props.onPick(dragDays(drag.base, drag.anchor, day));
  };

  const finish = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) {
      props.onPick(dragDays(drag.base, drag.anchor, drag.current));
      drag = null;
    }
  };

  // The browser took the gesture over to scroll the page.
  const cancel = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) {
      props.onPick(drag.base);
      drag = null;
    }
  };

  const dayLabel = (date: string) => {
    const count = byDate().get(date)?.count ?? 0;
    return `${fullDate(date)}, ${count === 1 ? '1 transaction' : `${count} transactions`}`;
  };

  return (
    <section
      aria-label="Transactions calendar"
      class="finn-card flex flex-col gap-3 p-2 pt-3 sm:p-5"
    >
      <div class="flex flex-wrap items-center gap-3 px-1 text-xs text-(--ui-muted-foreground) sm:px-0">
        <For each={legend}>
          {([, label, color]) => (
            <span class="inline-flex items-center gap-1.5">
              <span class={`size-2 rounded-full ${color}`} />
              {label}
            </span>
          )}
        </For>
      </div>

      {/* Six rows whatever the Period, so changing it moves nothing below. */}
      <div
        role="group"
        aria-label="Days to record on"
        class="grid touch-pan-y grid-cols-7 grid-rows-[auto_repeat(6,3.5rem)] gap-1 select-none sm:grid-rows-[auto_repeat(6,4rem)] sm:gap-1.5"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
      >
        <For each={weekdays}>
          {(weekday) => (
            <span
              aria-hidden="true"
              class="pb-1 text-center text-xs font-medium text-(--ui-muted-foreground)"
            >
              {weekday}
            </span>
          )}
        </For>
        <For each={props.days}>
          {(day, index) => (
            <button
              type="button"
              data-day={day.date}
              aria-label={dayLabel(day.date)}
              aria-pressed={picked().has(day.date) ? 'true' : 'false'}
              aria-current={day.date === props.today ? 'date' : undefined}
              style={index() === 0 ? { 'grid-column-start': weekdayColumn(day.date) } : undefined}
              // Pointers are handled by the grid. A press of Enter or Space has no detail.
              onClick={(event) => {
                if (event.detail === 0) {
                  props.onPick(dragDays(props.picked, day.date, day.date));
                }
              }}
              class={`flex touch-pan-y! flex-col items-start justify-between rounded-lg border p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) sm:rounded-xl sm:p-2 ${
                picked().has(day.date)
                  ? 'border-(--ui-foreground) bg-(--ui-muted) ring-1 ring-(--ui-foreground)'
                  : 'border-(--ui-border) bg-(--ui-surface) hover:bg-(--ui-muted)/50'
              }`}
            >
              <span
                class={`flex h-6 min-w-6 items-center text-sm tabular-nums ${
                  day.date === props.today
                    ? 'justify-center rounded-full bg-(--ui-primary) font-semibold text-(--ui-primary-foreground)'
                    : 'font-medium'
                }`}
              >
                {day.dayOfMonth}
              </span>
              <span class="flex gap-0.5 sm:gap-1">
                <For each={legend}>
                  {([kind, , color]) => (
                    <Show when={byDate().get(day.date)?.kinds.has(kind)}>
                      <span class={`size-2 rounded-full ${color}`} />
                    </Show>
                  )}
                </For>
              </span>
            </button>
          )}
        </For>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p aria-live="polite" class="px-1 text-sm sm:px-0 text-(--ui-muted-foreground)">
          {props.picked.length === 0
            ? 'Drag or tap to select days.'
            : `${dayCount(props.picked.length)} selected`}
        </p>
        <div class="flex items-center gap-2">
          <Button
            data-variant="ghost"
            class="h-9 rounded-full px-4 text-sm"
            disabled={props.picked.length === 0}
            onClick={() => props.onPick([])}
          >
            Clear
          </Button>
          <Button
            data-variant="solid"
            class="h-9 flex-1 rounded-full px-4 text-sm sm:min-w-44"
            disabled={props.picked.length === 0}
            onClick={() => props.onRecord()}
          >
            {props.picked.length === 0 ? 'Record' : `Record on ${dayCount(props.picked.length)}`}
          </Button>
        </div>
      </div>
    </section>
  );
}
