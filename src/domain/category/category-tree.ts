// Plain helpers with no Effect import, so client code can use them (ADR 0004).

export type CategoryLike = {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly kind: 'expense' | 'income';
  readonly system: boolean;
  readonly hidden: boolean;
};

export type CategoryTreeNode<T extends CategoryLike = CategoryLike> = {
  readonly category: T;
  readonly children: ReadonlyArray<T>;
};

export type PickerCategoryOption<T extends CategoryLike = CategoryLike> = {
  readonly category: T;
  readonly parentName: string | null;
  readonly depth: 0 | 1;
};

const compareParents = <T extends CategoryLike>(a: T, b: T) => {
  if (a.system !== b.system) {
    return a.system ? -1 : 1;
  }
  return a.name.localeCompare(b.name);
};

export const categoryMap = <T extends CategoryLike>(
  categories: ReadonlyArray<T>,
): ReadonlyMap<string, T> => new Map(categories.map((c) => [c.id, c]));

// Hiding a parent hides its whole branch in pickers while preserving each Subcategory's own flag.
export const isEffectivelyHidden = <T extends CategoryLike>(
  category: T,
  byId: ReadonlyMap<string, T>,
): boolean => {
  if (category.hidden) {
    return true;
  }
  if (category.parentId === null) {
    return false;
  }
  return byId.get(category.parentId)?.hidden ?? false;
};

export const buildCategoryTree = <T extends CategoryLike>(
  categories: ReadonlyArray<T>,
): ReadonlyArray<CategoryTreeNode<T>> => {
  const parents = categories.filter((c) => c.parentId === null).sort(compareParents);
  const childrenByParent = new Map<string, Array<T>>();

  for (const c of categories) {
    if (c.parentId !== null) {
      const list = childrenByParent.get(c.parentId) ?? [];
      list.push(c);
      childrenByParent.set(c.parentId, list);
    }
  }

  return parents.map((parent) => ({
    category: parent,
    children: (childrenByParent.get(parent.id) ?? []).sort((a, b) => a.name.localeCompare(b.name)),
  }));
};

export const pickerCategories = <T extends CategoryLike>(
  categories: ReadonlyArray<T>,
  kind: 'expense' | 'income',
  includeId?: string | null,
): ReadonlyArray<PickerCategoryOption<T>> => {
  const matching = categories.filter((c) => c.kind === kind);
  const byId = categoryMap(matching);
  const tree = buildCategoryTree(matching);
  const options: Array<PickerCategoryOption<T>> = [];

  for (const node of tree) {
    const parentVisible =
      !isEffectivelyHidden(node.category, byId) || node.category.id === includeId;
    if (parentVisible) {
      options.push({ category: node.category, parentName: null, depth: 0 });
    }
    for (const child of node.children) {
      const childVisible = !isEffectivelyHidden(child, byId) || child.id === includeId;
      if (childVisible) {
        options.push({ category: child, parentName: node.category.name, depth: 1 });
      }
    }
  }

  return options;
};

export const categoryDisplayName = <T extends CategoryLike>(
  category: T,
  byId: ReadonlyMap<string, T>,
): string => {
  if (category.parentId === null) {
    return category.name;
  }
  const parent = byId.get(category.parentId);
  return parent ? `${parent.name} / ${category.name}` : category.name;
};
