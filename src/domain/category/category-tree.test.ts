import { describe, expect, it } from 'vitest';

import {
  buildCategoryTree,
  categoryDisplayName,
  categoryMap,
  isEffectivelyHidden,
  pickerCategories,
} from './category-tree';
import type { CategoryLike } from './category-tree';

const makeCategory = (
  overrides: Partial<CategoryLike> & { id: string; name: string },
): CategoryLike => ({
  parentId: null,
  kind: 'expense',
  system: false,
  hidden: false,
  ...overrides,
});

describe('category-tree', () => {
  const food = makeCategory({ id: 'food', name: 'Food & Drinks', system: true });
  const coffee = makeCategory({ id: 'coffee', name: 'Coffee', parentId: 'food' });
  const groceries = makeCategory({
    id: 'groceries',
    name: 'Groceries',
    parentId: 'food',
    hidden: true,
  });
  const transport = makeCategory({
    id: 'transport',
    name: 'Transport',
    system: true,
    hidden: true,
  });
  const taxi = makeCategory({ id: 'taxi', name: 'Taxi', parentId: 'transport' });
  const salary = makeCategory({ id: 'salary', name: 'Salary', kind: 'income', system: true });

  const all = [groceries, coffee, food, taxi, transport, salary];

  it('builds a 2-level tree with sorted parents and children', () => {
    const tree = buildCategoryTree(all.filter((c) => c.kind === 'expense'));
    expect(tree.map((n) => n.category.id)).toEqual(['food', 'transport']);
    expect(tree[0].children.map((c) => c.id)).toEqual(['coffee', 'groceries']);
    expect(tree[1].children.map((c) => c.id)).toEqual(['taxi']);
  });

  it('effectively hides Subcategories when their parent is hidden while preserving their own flag', () => {
    const byId = categoryMap(all);
    expect(isEffectivelyHidden(coffee, byId)).toBe(false);
    expect(isEffectivelyHidden(groceries, byId)).toBe(true);
    expect(isEffectivelyHidden(taxi, byId)).toBe(true);
    expect(taxi.hidden).toBe(false);
  });

  it('filters pickers by effective visibility and keeps includeId selectable', () => {
    const options = pickerCategories(all, 'expense');
    expect(options.map((o) => ({ id: o.category.id, depth: o.depth }))).toEqual([
      { id: 'food', depth: 0 },
      { id: 'coffee', depth: 1 },
    ]);

    const withIncluded = pickerCategories(all, 'expense', 'taxi');
    expect(withIncluded.map((o) => o.category.id)).toEqual(['food', 'coffee', 'taxi']);
  });

  it('formats Subcategory display names as Parent / Subcategory', () => {
    const byId = categoryMap(all);
    expect(categoryDisplayName(food, byId)).toBe('Food & Drinks');
    expect(categoryDisplayName(coffee, byId)).toBe('Food & Drinks / Coffee');
  });
});
