import { For, Show, createMemo, createSignal } from 'solid-js';

import type {
  HeatmapIntensity,
  SpendingHeatmapDay,
  SpendingHeatmapView,
} from '../../domain/transaction/spending-heatmap';
import { usePrivacy } from './privacy-context';

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const cellClass = (level: HeatmapIntensity) => {
  switch (level) {
    case 0:
      return 'bg-(--ui-muted)/60 text-(--ui-muted-foreground)';
    case 1:
      return 'bg-(--finn-heat-1) text-(--ui-foreground)';
    case 2:
      return 'bg-(--finn-heat-2) text-(--ui-foreground)';
    case 3:
      return 'bg-(--finn-heat-3) text-white';
    case 4:
      return 'bg-(--finn-danger) text-white';
  }
};

export function SpendingHeatmap(props: {
  heatmap: SpendingHeatmapView;
  selectedDate?: string | null;
  onSelectDate?: (date: string | null) => void;
}) {
  const privacy = usePrivacy();
  const [internalSelected, setInternalSelected] = createSignal<string | null>(null);
  const currentDate = () =>
    props.selectedDate !== undefined ? props.selectedDate : internalSelected();

  const toggleDate = (day: SpendingHeatmapDay) => {
    const next = currentDate() === day.date ? null : day.date;
    if (props.onSelectDate) {
      props.onSelectDate(next);
    } else {
      setInternalSelected(next);
    }
  };

  const activeDay = createMemo(() => {
    const date = currentDate();
    if (!date) {
      return null;
    }
    return props.heatmap.days.find((d) => d.date === date) ?? null;
  });

  return (
    <section
      aria-labelledby="spending-heatmap-heading"
      class="finn-card flex flex-col gap-3 p-4 sm:p-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <h2 id="spending-heatmap-heading" class="text-sm font-semibold">
            Daily spending
          </h2>
          <p class="text-xs text-(--ui-muted-foreground)">
            {props.heatmap.activeDays === 0
              ? 'No expenses recorded in this Period.'
              : `${props.heatmap.activeDays} active ${props.heatmap.activeDays === 1 ? 'day' : 'days'}`}
            <Show when={props.heatmap.activeDays > 0}>
              <Show when={props.heatmap.peakDay}>
                {(peak) => (
                  <>
                    {' · Peak '}
                    <span class="money">
                      {privacy.money(peak().amount, props.heatmap.currency)}
                    </span>{' '}
                    on {shortDate(peak().date)}
                  </>
                )}
              </Show>
            </Show>
          </p>
        </div>
        <div class="flex items-center gap-1 text-xs text-(--ui-muted-foreground)">
          <span>Less</span>
          <For each={[0, 1, 2, 3, 4] as const}>
            {(level) => <span class={`size-3 rounded-xs ${cellClass(level)}`} />}
          </For>
          <span>More</span>
        </div>
      </div>

      <div class="grid grid-cols-7 gap-1.5 sm:grid-cols-10 md:grid-cols-11 lg:grid-cols-7">
        <For each={props.heatmap.days}>
          {(day) => {
            const isPicked = () => activeDay()?.date === day.date;
            return (
              <button
                type="button"
                onClick={() => toggleDate(day)}
                title={`${shortDate(day.date)}: ${privacy.money(day.amount, props.heatmap.currency)}`}
                aria-label={`${shortDate(day.date)}, ${privacy.money(day.amount, props.heatmap.currency)}`}
                aria-pressed={isPicked() ? 'true' : 'false'}
                class={`flex h-11 flex-col items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-[transform,background-color,color] duration-150 ease-(--ease-out) active:scale-97 motion-reduce:transition-colors motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) sm:h-9 ${cellClass(day.level)} ${
                  isPicked() ? 'ring-2 ring-(--ui-foreground) ring-offset-1' : ''
                }`}
              >
                <span>{day.dayOfMonth}</span>
              </button>
            );
          }}
        </For>
      </div>

      {/* Always here, so picking a day does not push the page down. */}
      <Show
        when={activeDay()}
        fallback={
          <p class="finn-inset px-3.5 py-2 text-xs text-(--ui-muted-foreground)">
            Pick a day to see its spending.
          </p>
        }
      >
        {(day) => (
          <div class="finn-inset flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
            <span class="font-semibold">{shortDate(day().date)}</span>
            <span class="tabular-nums">
              <span class="money">{privacy.money(day().amount, props.heatmap.currency)}</span> (
              {day().count} {day().count === 1 ? 'expense' : 'expenses'})
            </span>
          </div>
        )}
      </Show>
    </section>
  );
}
