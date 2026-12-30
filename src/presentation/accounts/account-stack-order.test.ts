import { describe, expect, it } from 'vitest';

import {
  applyPersistentOrder,
  clampDragOffset,
  computeSiblingShift,
  computeTargetSlot,
  moveItem,
  stackDisplayOrder,
  visualToPersistentOrder,
} from './account-stack-order';

const accounts = [{ id: 'bca' }, { id: 'jago' }, { id: 'gopay' }, { id: 'cash' }] as const;
const elastic = (over: number) => over * 0.25;

describe('account stack order', () => {
  it('renders persistent order with sortOrder 0 at the bottom front slot', () => {
    expect(stackDisplayOrder(accounts, null).map((a) => a.id)).toEqual([
      'cash',
      'gopay',
      'jago',
      'bca',
    ]);
  });

  it('brings a clicked strip to the front without changing other cards relative order', () => {
    expect(stackDisplayOrder(accounts, 'gopay').map((a) => a.id)).toEqual([
      'cash',
      'jago',
      'bca',
      'gopay',
    ]);
    // Clearing the temporary pick returns to the original persistent order.
    expect(stackDisplayOrder(accounts, null).map((a) => a.id)).toEqual([
      'cash',
      'gopay',
      'jago',
      'bca',
    ]);
  });

  it('reorders items and converts visual order back to persistent sortOrder', () => {
    const visual = stackDisplayOrder(accounts, null).map((a) => a.id);
    const reorderedVisual = moveItem(visual, 0, 2); // cash moved behind front card
    expect(reorderedVisual).toEqual(['gopay', 'jago', 'cash', 'bca']);
    expect(visualToPersistentOrder(reorderedVisual)).toEqual(['bca', 'cash', 'jago', 'gopay']);
  });

  it('applies optimistic order while keeping newly arrived accounts at the end', () => {
    const withNew = [...accounts, { id: 'ovo' }];
    expect(applyPersistentOrder(withNew, ['gopay', 'bca', 'missing']).map((a) => a.id)).toEqual([
      'gopay',
      'bca',
      'jago',
      'cash',
      'ovo',
    ]);
  });

  it('computes target slots and sibling shifts during drag', () => {
    const step = 56;
    expect(computeTargetSlot(0, 27, step, 4)).toBe(0);
    expect(computeTargetSlot(0, 29, step, 4)).toBe(1);
    expect(computeTargetSlot(0, 500, step, 4)).toBe(3);
    expect(computeTargetSlot(3, -56, step, 4)).toBe(2);
    expect(computeTargetSlot(3, -500, step, 4)).toBe(0);

    // Dragging index 0 down to index 2 shifts indices 1 and 2 up by one step.
    expect([0, 1, 2, 3].map((i) => computeSiblingShift(i, 0, 2, step))).toEqual([0, -56, -56, 0]);
    // Dragging index 3 up to index 1 shifts indices 1 and 2 down by one step.
    expect([0, 1, 2, 3].map((i) => computeSiblingShift(i, 3, 1, step))).toEqual([0, 56, 56, 0]);
  });

  it('applies elastic resistance past the top and bottom bounds of the stack', () => {
    expect(clampDragOffset(-100, 0, 4, 56, elastic)).toBe(-25);
    expect(clampDragOffset(100, 0, 4, 56, elastic)).toBe(100);
    expect(clampDragOffset(268, 0, 4, 56, elastic)).toBe(168 + 25);
  });
});
