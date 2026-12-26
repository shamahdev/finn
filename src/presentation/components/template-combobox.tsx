import { Button } from '@ui-sdk/solid/button';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIcon,
  ComboboxItemIndicator,
  ComboboxItemText,
  ComboboxList,
  ComboboxTrigger,
} from '@ui-sdk/solid/combobox';
import { For, Show, createMemo, createSignal, untrack } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { BoltFilledIcon, CheckIcon, PlusIcon, SearchIcon } from './icons';

type UiSlot = ParentProps['children'];

export type TemplateOption<T extends string = string> = {
  readonly value: T;
  readonly label: string;
  readonly keywords?: ReadonlyArray<string>;
  // A second line in the grid, such as an Account's label.
  readonly detail?: string;
  // Puts a bolt beside the name. The text says what the bolt means.
  readonly boltLabel?: string;
  readonly renderIcon?: () => UiSlot;
  readonly renderSmallIcon?: () => UiSlot;
};

export type TemplateGroup<T extends string = string> = {
  readonly label: string;
  readonly items: ReadonlyArray<TemplateOption<T>>;
};

export function TemplateCombobox<T extends string>(props: {
  groups: ReadonlyArray<TemplateGroup<T>>;
  name?: string;
  value?: T | null;
  defaultValue?: T | null;
  onValueChange?: (value: T | null) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  triggerLabel?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyActionLabel?: (query: string) => string;
  onEmptyAction?: (query: string) => void;
  columnsClass?: string;
}) {
  const [anchor, setAnchor] = createSignal<HTMLDivElement | null>(null);
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [internalValue, setInternalValue] = createSignal<string | null>(
    untrack(() => props.defaultValue ?? null),
  );

  const isControlled = () => props.value !== undefined;
  const optionByValue = createMemo(() => {
    const map = new Map<string, TemplateOption<T>>();
    for (const group of props.groups) {
      for (const item of group.items) {
        map.set(item.value, item);
      }
    }
    return map;
  });

  const currentValue = (): T | null => {
    if (isControlled()) {
      return props.value ?? null;
    }
    const raw = internalValue();
    return raw === null ? null : (optionByValue().get(raw)?.value ?? null);
  };

  const selectedOption = createMemo(() => {
    const val = currentValue();
    return val === null ? undefined : optionByValue().get(val);
  });

  const itemToLabel = (value: T) => optionByValue().get(value)?.label ?? value;
  const trimmedQuery = () => query().trim();

  return (
    <Combobox
      name={props.name}
      required={props.required}
      disabled={props.disabled}
      open={open()}
      onOpenChange={setOpen}
      value={currentValue()}
      onValueChange={(next) => {
        if (!isControlled()) {
          setInternalValue(() => next);
        }
        props.onValueChange?.(next);
      }}
      onQueryChange={(next) => setQuery(next)}
      itemToLabel={itemToLabel}
      autoHighlight="selected"
    >
      <div ref={setAnchor} class="relative flex items-center">
        <span
          aria-hidden="true"
          class="pointer-events-none absolute start-2.5 z-10 flex size-5 items-center justify-center"
        >
          <Show
            when={selectedOption()?.renderSmallIcon ?? selectedOption()?.renderIcon}
            keyed
            fallback={<SearchIcon class="size-4 text-(--ui-muted-foreground)" />}
          >
            {(render) => render()}
          </Show>
        </span>
        <ComboboxInput
          aria-label={props.ariaLabel}
          placeholder={props.placeholder ?? 'Search templates...'}
          class="w-full ps-9"
          onClick={() => {
            if (!props.disabled && !open()) {
              setOpen(true);
            }
          }}
        />
        <ComboboxTrigger aria-label={props.triggerLabel ?? 'Show templates'} />
      </div>
      <ComboboxContent
        anchor={anchor()}
        sideOffset={6}
        class="max-h-[min(22rem,var(--available-height))] w-(--anchor-width) overflow-y-auto p-2"
      >
        <ComboboxEmpty class="empty:p-0 flex flex-col items-center gap-2.5 px-3 py-5 text-center text-sm text-(--ui-muted-foreground)">
          <span>{props.emptyTitle ?? 'No matching templates.'}</span>
          <Show when={props.onEmptyAction && trimmedQuery().length > 0}>
            <Button
              type="button"
              class="h-8 rounded-full px-3 text-xs"
              onClick={() => {
                const nextName = trimmedQuery();
                setOpen(false);
                props.onEmptyAction?.(nextName);
              }}
            >
              <PlusIcon class="size-3.5" />
              {props.emptyActionLabel
                ? props.emptyActionLabel(trimmedQuery())
                : `Create "${trimmedQuery()}"`}
            </Button>
          </Show>
        </ComboboxEmpty>
        <ComboboxList class="flex flex-col gap-2">
          <For each={props.groups}>
            {(group) => (
              <ComboboxGroup
                class={`grid gap-1.5 ${props.columnsClass ?? 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'}`}
              >
                <ComboboxGroupLabel class="col-span-full px-1 pt-1 text-xs font-medium text-(--ui-muted-foreground)">
                  {group.label}
                </ComboboxGroupLabel>
                <For each={group.items}>
                  {(item) => (
                    <ComboboxItem
                      value={item.value}
                      label={item.label}
                      keywords={item.keywords ? [...item.keywords] : undefined}
                      class="relative flex flex-col items-center justify-center gap-1.5 rounded-xl border border-(--ui-border) bg-(--ui-surface) px-2 py-2.5 text-center data-highlighted:border-(--ui-ring-border) data-highlighted:bg-(--ui-muted) data-selected:border-(--ui-foreground) data-selected:bg-(--ui-muted)"
                    >
                      <Show when={item.renderIcon} keyed>
                        {(render) => (
                          <ComboboxItemIcon class="flex items-center justify-center">
                            {render()}
                          </ComboboxItemIcon>
                        )}
                      </Show>
                      <span class="flex w-full items-center justify-center gap-1">
                        <ComboboxItemText class="line-clamp-2 min-w-0 flex-initial text-xs font-medium break-words text-(--ui-foreground)" />
                        <Show when={item.boltLabel}>
                          {(label) => (
                            <span
                              title={label()}
                              class="flex shrink-0 text-(--ui-muted-foreground)"
                            >
                              <BoltFilledIcon class="size-3.5" />
                              <span class="sr-only">{label()}</span>
                            </span>
                          )}
                        </Show>
                      </span>
                      <Show when={item.detail}>
                        <span class="w-full truncate text-[11px] text-(--ui-muted-foreground)">
                          {item.detail}
                        </span>
                      </Show>
                      <ComboboxItemIndicator class="absolute top-1.5 end-1.5 hidden size-4 items-center justify-center rounded-full bg-(--ui-primary) text-(--ui-primary-foreground) data-selected:flex">
                        <CheckIcon class="size-2.5" />
                      </ComboboxItemIndicator>
                    </ComboboxItem>
                  )}
                </For>
              </ComboboxGroup>
            )}
          </For>
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
