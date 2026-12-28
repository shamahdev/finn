import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/solid/collapsible';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { For, Show, createMemo } from 'solid-js';

import type { CategoryLike } from '../../domain/category/category-tree';
import { categoryMap } from '../../domain/category/category-tree';
import type { Currency } from '../../domain/money/amounts';
import { ChevronDownIcon, CornerDownRightIcon } from './icons';
import { usePrivacy } from './privacy-context';

export type CategoryTotalRow = {
  readonly categoryId: string;
  readonly parentId?: string | null;
  readonly name: string;
  readonly currency: Currency;
  readonly total: number;
};

type GroupedTotal = {
  readonly key: string;
  readonly categoryId: string;
  readonly name: string;
  readonly currency: Currency;
  readonly total: number;
  readonly directTotal: number;
  readonly children: ReadonlyArray<{
    readonly categoryId: string;
    readonly name: string;
    readonly total: number;
  }>;
};

export function groupTotalsByParent(
  items: ReadonlyArray<CategoryTotalRow>,
  categories: ReadonlyArray<CategoryLike>,
): ReadonlyArray<GroupedTotal> {
  const byId = categoryMap(categories);
  const groups = new Map<
    string,
    {
      categoryId: string;
      name: string;
      currency: Currency;
      total: number;
      directTotal: number;
      children: Array<{ categoryId: string; name: string; total: number }>;
    }
  >();

  for (const item of items) {
    const cat = byId.get(item.categoryId);
    const parentId = item.parentId ?? cat?.parentId ?? null;
    const rootId = parentId ?? item.categoryId;
    const rootName =
      parentId !== null ? (byId.get(parentId)?.name ?? item.name) : (cat?.name ?? item.name);
    const key = `${rootId}:${item.currency}`;
    const existing = groups.get(key) ?? {
      categoryId: rootId,
      name: rootName,
      currency: item.currency,
      total: 0,
      directTotal: 0,
      children: [],
    };
    existing.total += item.total;
    if (parentId !== null) {
      existing.children.push({
        categoryId: item.categoryId,
        name: cat?.name ?? item.name,
        total: item.total,
      });
    } else {
      existing.directTotal += item.total;
    }
    groups.set(key, existing);
  }

  return [...groups.entries()]
    .map(([key, g]) => ({
      key,
      ...g,
      children: g.children.sort((a, b) => b.total - a.total),
    }))
    .sort((a, b) => b.total - a.total);
}

export function CategoryBreakdown(props: {
  items: ReadonlyArray<CategoryTotalRow>;
  categories: ReadonlyArray<CategoryLike>;
  emptyText: string;
  compact?: boolean;
}) {
  const privacy = usePrivacy();
  const grouped = createMemo(() => groupTotalsByParent(props.items, props.categories));

  const totalsByCurrency = createMemo(() => {
    const map = new Map<Currency, number>();
    for (const item of grouped()) {
      map.set(item.currency, (map.get(item.currency) ?? 0) + item.total);
    }
    return map;
  });

  return (
    <Show
      when={grouped().length > 0}
      fallback={<p class="text-sm text-(--ui-muted-foreground)">{props.emptyText}</p>}
    >
      <ul class={props.compact ? 'flex flex-col gap-2 text-sm' : 'flex flex-col gap-3'}>
        <For each={grouped()}>
          {(group) => (
            <li class="flex flex-col gap-1.5">
              <Show
                when={group.children.length > 0}
                fallback={
                  props.compact ? (
                    <div class="flex items-start justify-between gap-4">
                      <span class="min-w-0 wrap-anywhere">{group.name}</span>
                      <span class="money shrink-0">
                        {privacy.money(group.total, group.currency)}
                      </span>
                    </div>
                  ) : (
                    <Meter
                      value={group.total}
                      min={0}
                      max={totalsByCurrency().get(group.currency) || 1}
                      format={() => privacy.money(group.total, group.currency)}
                    >
                      <MeterLabel>{group.name}</MeterLabel>
                      <MeterValue class="money" />
                      <MeterTrack>
                        <MeterIndicator />
                      </MeterTrack>
                    </Meter>
                  )
                }
              >
                <Collapsible>
                  <div class="flex flex-col gap-1">
                    <Show
                      when={props.compact}
                      fallback={
                        <Meter
                          value={group.total}
                          min={0}
                          max={totalsByCurrency().get(group.currency) || 1}
                          format={() => privacy.money(group.total, group.currency)}
                        >
                          <MeterLabel>
                            <CollapsibleTrigger class="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-inherit hover:underline">
                              <span>{group.name}</span>
                              <ChevronDownIcon class="size-3.5 text-(--ui-muted-foreground) transition-transform duration-150 ease-(--ease-out) data-open:rotate-180 motion-reduce:transition-none" />
                            </CollapsibleTrigger>
                          </MeterLabel>
                          <MeterValue class="money" />
                          <MeterTrack>
                            <MeterIndicator />
                          </MeterTrack>
                        </Meter>
                      }
                    >
                      <div class="flex items-start justify-between gap-4">
                        <CollapsibleTrigger class="inline-flex min-w-0 items-center gap-1 border-0 bg-transparent p-0 text-start text-inherit hover:underline">
                          <span class="min-w-0 wrap-anywhere">{group.name}</span>
                          <ChevronDownIcon class="size-3.5 shrink-0 text-(--ui-muted-foreground) transition-transform duration-150 ease-(--ease-out) data-open:rotate-180 motion-reduce:transition-none" />
                        </CollapsibleTrigger>
                        <span class="money shrink-0">
                          {privacy.money(group.total, group.currency)}
                        </span>
                      </div>
                    </Show>
                    <CollapsiblePanel>
                      <ul class="mt-1 flex flex-col gap-1 ps-4 text-xs text-(--ui-muted-foreground)">
                        <Show when={group.directTotal > 0}>
                          <li class="flex items-start justify-between gap-4">
                            <span class="flex min-w-0 items-center gap-1.5">
                              <CornerDownRightIcon class="size-3 shrink-0" />
                              <span class="min-w-0 wrap-anywhere">Direct ({group.name})</span>
                            </span>
                            <span class="money shrink-0">
                              {privacy.money(group.directTotal, group.currency)}
                            </span>
                          </li>
                        </Show>
                        <For each={group.children}>
                          {(child) => (
                            <li class="flex items-start justify-between gap-4">
                              <span class="flex min-w-0 items-center gap-1.5">
                                <CornerDownRightIcon class="size-3 shrink-0" />
                                <span class="min-w-0 wrap-anywhere">{child.name}</span>
                              </span>
                              <span class="money shrink-0">
                                {privacy.money(child.total, group.currency)}
                              </span>
                            </li>
                          )}
                        </For>
                      </ul>
                    </CollapsiblePanel>
                  </div>
                </Collapsible>
              </Show>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
