import { For, Show, createMemo, createSignal } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { NetWorthHistoryView, NetWorthPoint } from '../../domain/net-worth/net-worth-history';

const chartWidth = 560;
const chartHeight = 148;
const padX = 18;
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
    const innerW = chartWidth - padX * 2;
    const innerH = chartHeight - padTop - padBottom;

    const coords = pts.map((p, index) => {
      const x = pts.length === 1 ? chartWidth / 2 : padX + (index / (pts.length - 1)) * innerW;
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
      class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs sm:p-5"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div class="flex flex-col gap-0.5">
          <h2 id="net-worth-trend-heading" class="text-sm font-semibold">
            Net worth trend
          </h2>
          <Show when={activePoint()}>
            {(point) => (
              <p class="text-xs text-(--ui-muted-foreground) tabular-nums">
                {point().label}: {formatMoney(point().netWorth, 'IDR')}
              </p>
            )}
          </Show>
        </div>
        <Show when={deltaInfo()}>
          {(info) => (
            <span
              class={`rounded px-2 py-0.5 text-xs font-medium tabular-nums ${
                info().positive
                  ? 'bg-emerald-600/10 text-emerald-700'
                  : 'bg-(--ui-destructive)/12 text-(--ui-destructive)'
              }`}
            >
              {info().positive ? '+' : ''}
              {compactIdr(info().delta)}
              {info().pct !== null ? ` (${info().positive ? '+' : ''}${info().pct}%)` : ''} vs last
              Period
            </span>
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
          <div class="flex flex-col gap-1.5">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label="Net worth over the last 6 Periods"
              class="h-36 w-full overflow-visible"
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
                        class="fill-(--ui-surface) stroke-(--ui-foreground) transition-all"
                        stroke-width="2"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={14}
                        fill="transparent"
                        class="cursor-pointer"
                        onMouseEnter={() => setHoveredKey(pt.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        onClick={() => setHoveredKey((prev) => (prev === pt.key ? null : pt.key))}
                      >
                        <title>
                          {pt.label}: {formatMoney(pt.netWorth, 'IDR')}
                        </title>
                      </circle>
                    </g>
                  );
                }}
              </For>
            </svg>
            <div class="grid grid-cols-6 text-center text-[11px] text-(--ui-muted-foreground)">
              <For each={props.history.points}>
                {(pt) => (
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredKey(pt.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => setHoveredKey((prev) => (prev === pt.key ? null : pt.key))}
                    class={`rounded py-0.5 transition-colors ${
                      activePoint()?.key === pt.key
                        ? 'font-semibold text-(--ui-foreground)'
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
