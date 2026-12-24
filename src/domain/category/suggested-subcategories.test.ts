import { describe, expect, it } from 'vitest';

import type { CategoryLike } from './category-tree';
import { suggestedSubcategories } from './suggested-subcategories';

const category = (name: string, overrides: Partial<CategoryLike> = {}): CategoryLike => ({
  id: name,
  parentId: null,
  name,
  kind: 'expense',
  system: true,
  hidden: false,
  ...overrides,
});

describe('suggestedSubcategories', () => {
  const family = category('Family & Pets');

  it('suggests names for a known top-level Category', () => {
    expect(suggestedSubcategories(family, [family])).toEqual([
      'Childcare',
      'Pets',
      'Support for Parents',
    ]);
    expect(suggestedSubcategories(category('Salary', { kind: 'income' }), [])).toEqual(['THR']);
  });

  it('leaves out names the User already has, wherever they sit', () => {
    const existing = [
      family,
      category('pets', { system: false }),
      category('Childcare', { system: false, parentId: family.id }),
      category('Support for Parents', { kind: 'income', system: false }),
    ];
    expect(suggestedSubcategories(family, existing)).toEqual(['Support for Parents']);
  });

  it('suggests nothing for other Categories or for a Subcategory', () => {
    expect(suggestedSubcategories(category('Shopping'), [])).toEqual([]);
    expect(suggestedSubcategories(category('Housing', { parentId: 'x' }), [])).toEqual([]);
  });
});
