import { For, Show, createMemo, createSignal } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { NetWorthHistoryView, NetWorthPoint } from '../../domain/net-worth/net-worth-history';
import { usePrivacy } from './privacy-context';
import { StatusPill } from './ui-primitives';

const chartWidth = 560;
const chartHeight = 152;
const padTop = 16;
const padBottom = 16;

const compactIdr = (amount: number) => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(1)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1000) {
    return `${sign}Rp${Math.round(abs / 1000)}K`;
  }
  return formatMoney(amount, 'IDR');
};

export function NetWorthChart(props: { history: NetWorthHistoryView }) {
  const privacy = usePrivacy();
  const [hoveredKey, setHoveredKey] = createSignal<string | null>(null);

  const validPoints = createMemo(() =>
    props.history.points.filter(
      (p): p is NetWorthPoint & { readonly netWorth: number } => p.netWorth !== null,
    ),
  );

  const geometry = createMemo(() => {
    const pts = validPoints();
    if (pts.length === 0) {
      return null;
    }
    const values = pts.map((p) => p.netWorth);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const slots = props.history.points;
    const innerH = chartHeight - padTop - padBottom;

    const coords = pts.map((p) => {
      // Centre of the Period's column, so each point sits above its label.
      const slot = slots.findIndex((point) => point.key === p.key);
      const x = ((slot + 0.5) / slots.length) * chartWidth;
      const y =
        min === max ? padTop + innerH / 2 : padTop + innerH - ((p.netWorth - min) / span) * innerH;
      return { ...p, x, y };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const last = coords.at(-1);
    const first = coords[0];
    const areaPath =
      first && last
        ? `${linePath} L ${last.x.toFixed(1)} ${(chartHeight - padBottom).toFixed(1)} L ${first.x.toFixed(1)} ${(chartHeight - padBottom).toFixed(1)} Z`
        : '';

    return { coords, linePath, areaPath, min, max };
  });

  const activePoint = createMemo(() => {
    const key = hoveredKey();
    const pts = validPoints();
    if (!key) {
      return pts.at(-1) ?? null;
    }
    return pts.find((p) => p.key === key) ?? pts.at(-1) ?? null;
  });

  const deltaInfo = createMemo(() => {
    const delta = props.history.delta;
    if (delta === null) {
      return null;
    }
    return {
      delta,
      pct: props.history.deltaPercent,
      positive: delta >= 0,
    };
  });

  return (
    <section
      aria-labelledby="net-worth-trend-heading"
      class="flex flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <h2 id="net-worth-trend-heading" class="text-base font-semibold">
            Net worth trend
          </h2>
          <Show when={activePoint()}>
            {(point) => (
              <p class="text-xs text-(--ui-muted-foreground) tabular-nums">
                {point().label}:{' '}
                <strong class="font-semibold text-(--ui-foreground)">
                  {privacy.money(point().netWorth, 'IDR')}
                </strong>
              </p>
            )}
          </Show>
        </div>
        <Show when={deltaInfo()}>
          {(info) => (
            <StatusPill tone={info().positive ? 'positive' : 'danger'} class="tabular-nums">
              {privacy.mask(
                `${info().positive ? '+' : ''}${compactIdr(info().delta)}${info().pct !== null ? ` (${info().positive ? '+' : ''}${info().pct}%)` : ''}`,
                '•••',
              )}{' '}
              vs last Period
            </StatusPill>
          )}
        </Show>
      </div>

      <Show
        when={geometry()}
        fallback={
          <p class="text-sm text-(--ui-muted-foreground)">
            Exchange rate unavailable to plot Net worth history.
          </p>
        }
      >
        {(geo) => (
          <div class="flex flex-col gap-2">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label="Net worth over the last 6 Periods"
              class="h-auto w-full overflow-visible text-(--ui-foreground)"
            >
              <defs>
                <linearGradient id="finn-nw-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="currentColor" stop-opacity="0.14" />
                  <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
                </linearGradient>
              </defs>
              <Show when={geo().coords.length > 1}>
                <path d={geo().areaPath} fill="url(#finn-nw-fill)" />
                <path
                  d={geo().linePath}
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </Show>
              <For each={geo().coords}>
                {(pt) => {
                  const isActive = () => activePoint()?.key === pt.key;
                  return (
                    <g>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive() ? 4.5 : 3}
                        class={
                          isActive()
                            ? 'fill-(--ui-foreground) stroke-(--ui-foreground) transition-all'
                            : 'fill-(--ui-surface) stroke-(--ui-foreground) transition-all'
                        }
                        stroke-width="2"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={16}
                        fill="transparent"
                        class="cursor-pointer"
                        onMouseEnter={() => setHoveredKey(pt.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        onClick={() => setHoveredKey((prev) => (prev === pt.key ? null : pt.key))}
                      >
                        <title>
                          {pt.label}: {privacy.money(pt.netWorth, 'IDR')}
                        </title>
                      </circle>
                    </g>
                  );
                }}
              </For>
            </svg>
            <div class="grid grid-cols-6 text-center text-xs text-(--ui-muted-foreground)">
              <For each={props.history.points}>
                {(pt) => (
                  <button
                    type="button"
                    aria-pressed={activePoint()?.key === pt.key ? 'true' : 'false'}
                    onMouseEnter={() => setHoveredKey(pt.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onFocus={() => setHoveredKey(pt.key)}
                    onBlur={() => setHoveredKey(null)}
                    onClick={() => setHoveredKey((prev) => (prev === pt.key ? null : pt.key))}
                    class={`rounded-full py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) ${
                      activePoint()?.key === pt.key
                        ? 'bg-(--ui-muted) font-semibold text-(--ui-foreground)'
                        : 'hover:text-(--ui-foreground)'
                    }`}
                  >
                    {pt.label}
                  </button>
                )}
              </For>
            </div>
          </div>
        )}
      </Show>
    </section>
  );
}
