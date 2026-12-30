import { createMemo } from 'solid-js';

import { pickerCategories } from '../../domain/category/category-tree';
import type { CategoryLike } from '../../domain/category/category-tree';
import { TemplateCombobox } from './template-combobox';
import type { TemplateGroup, TemplateOption } from './template-combobox';

// A searchable grid of Categories. Each parent with Subcategories heads its own
// group; the rest share one.
export function CategorySelect(props: {
  categories: ReadonlyArray<CategoryLike>;
  kind: 'expense' | 'income';
  name?: string;
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  includeId?: string | null;
  excludeIds?: ReadonlyArray<string>;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const groups = createMemo((): ReadonlyArray<TemplateGroup> => {
    const includeId = props.includeId ?? props.value ?? props.defaultValue ?? null;
    const byParent = new Map<string, Array<TemplateOption>>();
    for (const { category, parentName } of pickerCategories(
      props.categories,
      props.kind,
      includeId,
    )) {
      if (props.excludeIds?.includes(category.id)) {
        continue;
      }
      const heading = parentName ?? category.name;
      const items = byParent.get(heading) ?? [];
      items.push({
        value: category.id,
        label: category.name,
        keywords: parentName === null ? undefined : [parentName],
      });
      byParent.set(heading, items);
    }
    const all = [...byParent].map(([label, items]) => ({ label, items }));
    const branches = all.filter((group) => group.items.length > 1);
    const single = all.filter((group) => group.items.length === 1);
    return [
      ...branches,
      ...(single.length > 0
        ? [
            {
              label: branches.length > 0 ? 'More categories' : 'Categories',
              items: single.flatMap((group) => group.items),
            },
          ]
        : []),
    ];
  });

  return (
    <TemplateCombobox
      groups={groups()}
      name={props.name}
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      required={props.required}
      disabled={props.disabled}
      placeholder={props.placeholder ?? 'Search categories...'}
      ariaLabel={props.ariaLabel}
      triggerLabel="Show categories"
      columnsClass="grid-cols-2 @sm:grid-cols-3 @lg:grid-cols-4 @2xl:grid-cols-6"
      emptyTitle="No matching category."
    />
  );
}
