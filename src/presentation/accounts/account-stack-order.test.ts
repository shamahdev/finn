import { describe, expect, it } from 'vitest';

import {
  applyPersistentOrder,
  clampDragOffset,
  computePeekOffset,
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
    expect(stackDisplayOrder(accounts).map((a) => a.id)).toEqual(['cash', 'gopay', 'jago', 'bca']);
  });

  it('hovers a clicked back card up in place and slides front cards down without reordering', () => {
    expect([0, 1, 2, 3].map((i) => computePeekOffset(i, 1, 4, 156, 8))).toEqual([0, -8, 156, 156]);
    // Front card or no peek applies no offset.
    expect([0, 1, 2, 3].map((i) => computePeekOffset(i, 3, 4, 156, 8))).toEqual([0, 0, 0, 0]);
    expect([0, 1, 2, 3].map((i) => computePeekOffset(i, -1, 4, 156, 8))).toEqual([0, 0, 0, 0]);
  });

  it('reorders items and converts visual order back to persistent sortOrder', () => {
    const visual = stackDisplayOrder(accounts).map((a) => a.id);
    const reorderedVisual = moveItem(visual, 0, 2);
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
    const step = 64;
    expect(computeTargetSlot(0, 31, step, 4)).toBe(0);
    expect(computeTargetSlot(0, 33, step, 4)).toBe(1);
    expect(computeTargetSlot(0, 500, step, 4)).toBe(3);
    expect(computeTargetSlot(3, -64, step, 4)).toBe(2);
    expect(computeTargetSlot(3, -500, step, 4)).toBe(0);

    expect([0, 1, 2, 3].map((i) => computeSiblingShift(i, 0, 2, step))).toEqual([0, -64, -64, 0]);
    expect([0, 1, 2, 3].map((i) => computeSiblingShift(i, 3, 1, step))).toEqual([0, 64, 64, 0]);
  });

  it('applies elastic resistance past the top and bottom bounds of the stack', () => {
    expect(clampDragOffset(-100, 0, 4, 64, elastic)).toBe(-25);
    expect(clampDragOffset(100, 0, 4, 64, elastic)).toBe(100);
    expect(clampDragOffset(292, 0, 4, 64, elastic)).toBe(192 + 25);
  });
});
