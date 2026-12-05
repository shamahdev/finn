import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For, Show, createMemo } from 'solid-js';

import { pickerCategories } from '../../domain/category/category-tree';
import type { CategoryLike } from '../../domain/category/category-tree';

export function CategorySelect(props: {
  categories: ReadonlyArray<CategoryLike>;
  kind: 'expense' | 'income';
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  includeId?: string | null;
  excludeId?: string | null;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const options = createMemo(() => {
    const includeId = props.includeId ?? props.value ?? props.defaultValue ?? null;
    return pickerCategories(props.categories, props.kind, includeId).filter(
      (opt) => opt.category.id !== props.excludeId,
    );
  });

  return (
    <Select
      name={props.name}
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      required={props.required}
      disabled={props.disabled}
      placeholder={props.placeholder ?? 'Choose a Category'}
      aria-label={props.ariaLabel}
    >
      <SelectTrigger class="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <For each={options()}>
          {(option) => (
            <SelectItem value={option.category.id}>
              <span class={option.depth === 1 ? 'ps-4 text-(--ui-muted-foreground)' : ''}>
                <Show when={option.depth === 1}>
                  <span class="sr-only">{option.parentName} / </span>
                </Show>
                {option.category.name}
              </span>
            </SelectItem>
          )}
        </For>
      </SelectContent>
    </Select>
  );
}
