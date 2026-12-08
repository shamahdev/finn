import { For, Show, createMemo, createSignal } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type {
  HeatmapIntensity,
  SpendingHeatmapDay,
  SpendingHeatmapView,
} from '../../domain/transaction/spending-heatmap';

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
      return 'bg-amber-500/20 text-(--ui-foreground)';
    case 2:
      return 'bg-amber-500/40 text-(--ui-foreground)';
    case 3:
      return 'bg-orange-600/60 text-white';
    case 4:
      return 'bg-(--ui-destructive)/85 text-white';
  }
};

export function SpendingHeatmap(props: { heatmap: SpendingHeatmapView }) {
  const [selected, setSelected] = createSignal<SpendingHeatmapDay | null>(null);
  const activeDay = createMemo(() => {
    const current = selected();
    if (!current) {
      return null;
    }
    return props.heatmap.days.find((d) => d.date === current.date) ?? null;
  });

  return (
    <section
      aria-labelledby="spending-heatmap-heading"
      class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs sm:p-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <h2 id="spending-heatmap-heading" class="text-sm font-semibold">
            Daily spending
          </h2>
          <p class="text-xs text-(--ui-muted-foreground)">
            {props.heatmap.activeDays === 0
              ? 'No expenses recorded in this Period.'
              : `${props.heatmap.activeDays} active days${
                  props.heatmap.peakDay
                    ? ` · Peak ${formatMoney(props.heatmap.peakDay.amount, props.heatmap.currency)} on ${shortDate(props.heatmap.peakDay.date)}`
                    : ''
                }`}
          </p>
        </div>
        <div class="flex items-center gap-1 text-[11px] text-(--ui-muted-foreground)">
          <span>Less</span>
          <For each={[0, 1, 2, 3, 4] as const}>
            {(level) => <span class={`size-3 rounded-xs ${cellClass(level)}`} />}
          </For>
          <span>More</span>
        </div>
      </div>

      <div class="grid grid-cols-7 gap-1.5 sm:grid-cols-10 md:grid-cols-11">
        <For each={props.heatmap.days}>
          {(day) => {
            const isPicked = () => activeDay()?.date === day.date;
            return (
              <button
                type="button"
                onClick={() => setSelected((prev) => (prev?.date === day.date ? null : day))}
                title={`${shortDate(day.date)}: ${formatMoney(day.amount, props.heatmap.currency)}`}
                aria-label={`${shortDate(day.date)}, ${formatMoney(day.amount, props.heatmap.currency)}`}
                aria-pressed={isPicked() ? 'true' : 'false'}
                class={`flex h-9 flex-col items-center justify-center rounded-md text-xs font-medium tabular-nums transition-transform ${cellClass(day.level)} ${
                  isPicked() ? 'ring-2 ring-(--ui-foreground) ring-offset-1' : ''
                }`}
              >
                <span>{day.dayOfMonth}</span>
              </button>
            );
          }}
        </For>
      </div>

      <Show when={activeDay()}>
        {(day) => (
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--ui-background) px-3 py-2 text-xs">
            <span class="font-medium">{shortDate(day().date)}</span>
            <span class="tabular-nums">
              {formatMoney(day().amount, props.heatmap.currency)} ({day().count}{' '}
              {day().count === 1 ? 'expense' : 'expenses'})
            </span>
          </div>
        )}
      </Show>
    </section>
  );
}
