import { Show, createMemo, createSignal } from 'solid-js';

import type { Currency } from '../../domain/money/amounts';
import type { Period } from '../../domain/period/period';
import { addDays } from '../../domain/schedule/recurrence';
import { usePrivacy } from './privacy-context';
import { StatusPill } from './ui-primitives';

const chartWidth = 560;
const chartHeight = 152;
const padTop = 12;
const padBottom = 8;

const daysIn = (period: Period) =>
  (Date.parse(period.end) - Date.parse(period.start)) / 86_400_000 + 1;

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

// Spending added up day by day, against the same days of the Period before.
export function SpendingPaceChart(props: {
  spending: {
    readonly current: ReadonlyArray<number> | null;
    readonly previous: ReadonlyArray<number> | null;
  };
  period: Period;
  currency: Currency;
}) {
  const privacy = usePrivacy();
  // Counted from 0. Null shows the latest day.
  const [picked, setPicked] = createSignal<number | null>(null);

  const chart = createMemo(() => {
    const { current, previous } = props.spending;
    if (!current || !previous) {
      return null;
    }
    const days = Math.max(daysIn(props.period), previous.length);
    const max = Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0);
    const x = (day: number) => (day / (days - 1)) * chartWidth;
    const y = (total: number) =>
      chartHeight - padBottom - (total / (max || 1)) * (chartHeight - padTop - padBottom);
    const path = (totals: ReadonlyArray<number>) =>
      totals
        .map((total, day) => `${day === 0 ? 'M' : 'L'} ${x(day).toFixed(1)} ${y(total).toFixed(1)}`)
        .join(' ');
    return { current, previous, days, max, x, y, path };
  });

  const day = () => picked() ?? (props.spending.current?.length ?? 1) - 1;
  const spent = () => props.spending.current?.[day()];
  // A shorter Period before keeps its final total.
  const before = () => props.spending.previous?.[day()] ?? props.spending.previous?.at(-1) ?? 0;
  const difference = () => {
    const total = spent();
    return total === undefined ? null : total - before();
  };

  const amount = (total: number | undefined) =>
    total === undefined ? 'Not yet' : privacy.money(total, props.currency);
  const dayLabel = () => shortDate(addDays(props.period.start, day()));

  return (
    <section
      aria-labelledby="spending-pace-heading"
      class="finn-card flex flex-col gap-4 p-4 sm:p-5"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <h2 id="spending-pace-heading" class="text-base font-semibold">
            Spending so far
          </h2>
          <Show when={chart()}>
            <p class="text-xs text-(--ui-muted-foreground) tabular-nums">
              By {dayLabel()} (day {day() + 1})
            </p>
          </Show>
        </div>
        <Show when={chart()?.max ? difference() : null} keyed>
          {(delta) => (
            <StatusPill tone={delta > 0 ? 'warning' : 'positive'} class="money">
              {privacy.money(Math.abs(delta), props.currency)} {delta > 0 ? 'more' : 'less'} than
              last period
            </StatusPill>
          )}
        </Show>
      </div>

      <Show
        when={chart()}
        fallback={
          <p class="text-sm text-(--ui-muted-foreground)">
            Exchange rate unavailable to compare spending.
          </p>
        }
      >
        {(view) => (
          <Show
            when={view().max > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">No spending this period or last.</p>
            }
          >
            <dl class="flex flex-wrap gap-x-6 gap-y-1 text-xs">
              <div class="flex items-center gap-2">
                <dt class="flex items-center gap-2 text-(--ui-muted-foreground)">
                  <span aria-hidden="true" class="w-4 border-t-2 border-(--ui-foreground)" />
                  This period
                </dt>
                <dd class="money m-0">{amount(spent())}</dd>
              </div>
              <div class="flex items-center gap-2">
                <dt class="flex items-center gap-2 text-(--ui-muted-foreground)">
                  <span
                    aria-hidden="true"
                    class="w-4 border-t-2 border-dashed border-(--ui-muted-foreground)"
                  />
                  Last period
                </dt>
                <dd class="money m-0">{amount(before())}</dd>
              </div>
            </dl>

            <div class="flex flex-col gap-2">
              <div class="relative rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-(--ui-ring-border)">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  aria-hidden="true"
                  class="block h-auto w-full overflow-visible text-(--ui-foreground)"
                >
                  <line
                    x1="0"
                    x2={chartWidth}
                    y1={view().y(0)}
                    y2={view().y(0)}
                    class="stroke-(--ui-border)"
                    vector-effect="non-scaling-stroke"
                  />
                  <line
                    x1={view().x(day())}
                    x2={view().x(day())}
                    y1="0"
                    y2={view().y(0)}
                    class="stroke-(--ui-input)"
                    vector-effect="non-scaling-stroke"
                  />
                  <path
                    d={view().path(view().previous)}
                    fill="none"
                    class="stroke-(--ui-muted-foreground)"
                    stroke-width="1.5"
                    stroke-dasharray="4 4"
                    stroke-linejoin="round"
                    vector-effect="non-scaling-stroke"
                  />
                  <path
                    d={view().path(view().current)}
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    vector-effect="non-scaling-stroke"
                  />
                  <Show when={spent() !== undefined}>
                    <circle
                      cx={view().x(day())}
                      cy={view().y(spent() ?? 0)}
                      r="5"
                      class="fill-(--ui-foreground) stroke-(--ui-surface)"
                      stroke-width="2"
                    />
                  </Show>
                </svg>
                {/* Reads any day by drag, hover or arrow keys. */}
                <input
                  type="range"
                  aria-label="Day of the period"
                  aria-valuetext={`${dayLabel()}: this period ${amount(spent())}, last period ${amount(before())}`}
                  min="0"
                  max={view().days - 1}
                  value={day()}
                  onInput={(event) => setPicked(event.currentTarget.valueAsNumber)}
                  onPointerMove={(event) => {
                    if (event.pointerType === 'mouse') {
                      const box = event.currentTarget.getBoundingClientRect();
                      const at = (event.clientX - box.left) / box.width;
                      setPicked(Math.round(Math.min(1, Math.max(0, at)) * (view().days - 1)));
                    }
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === 'mouse') {
                      setPicked(null);
                    }
                  }}
                  class="absolute inset-0 m-0 size-full cursor-pointer touch-pan-y appearance-none opacity-0 [&::-moz-range-thumb]:w-px [&::-webkit-slider-thumb]:w-px [&::-webkit-slider-thumb]:appearance-none"
                />
              </div>
              <div
                aria-hidden="true"
                class="flex justify-between text-xs text-(--ui-muted-foreground) tabular-nums"
              >
                <span>Day 1</span>
                <span>Day {view().days}</span>
              </div>
            </div>
          </Show>
        )}
      </Show>
    </section>
  );
}
