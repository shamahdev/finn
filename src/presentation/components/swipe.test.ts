import { describe, expect, it } from 'vitest';

import {
  RECORD_KINDS,
  adjacentAppView,
  adjacentItem,
  computeVelocity,
  directionBetween,
  normalizePathname,
  resolveSwipeOffset,
  rubberBand,
  shouldCommitSwipe,
} from './swipe';

describe('swipe navigation helpers', () => {
  it('normalizes pathnames with trailing slashes', () => {
    expect(normalizePathname('/')).toBe('/');
    expect(normalizePathname('/transactions/')).toBe('/transactions');
    expect(normalizePathname('/bills///')).toBe('/bills');
  });

  it('finds adjacent main app views for left and right swipes', () => {
    expect(adjacentAppView('/', 1)).toBeNull();
    expect(adjacentAppView('/', -1)).toBe('/transactions');
    expect(adjacentAppView('/transactions', 1)).toBe('/');
    expect(adjacentAppView('/transactions', -1)).toBe('/budgets');
    expect(adjacentAppView('/budgets/', 1)).toBe('/transactions');
    expect(adjacentAppView('/budgets', -1)).toBe('/bills');
    expect(adjacentAppView('/bills', 1)).toBe('/budgets');
    expect(adjacentAppView('/bills', -1)).toBeNull();
    expect(adjacentAppView('/stats', -1)).toBeNull();
    expect(adjacentAppView('/settings', 1)).toBeNull();
  });

  it('finds adjacent transaction kinds for left and right swipes', () => {
    expect(adjacentItem(RECORD_KINDS, 'expense', 1)).toBeNull();
    expect(adjacentItem(RECORD_KINDS, 'expense', -1)).toBe('income');
    expect(adjacentItem(RECORD_KINDS, 'income', 1)).toBe('expense');
    expect(adjacentItem(RECORD_KINDS, 'income', -1)).toBe('transfer');
    expect(adjacentItem(RECORD_KINDS, 'transfer', 1)).toBe('income');
    expect(adjacentItem(RECORD_KINDS, 'transfer', -1)).toBeNull();
  });

  it('computes swipe direction between items', () => {
    expect(directionBetween(RECORD_KINDS, 'expense', 'income')).toBe(-1);
    expect(directionBetween(RECORD_KINDS, 'expense', 'transfer')).toBe(-1);
    expect(directionBetween(RECORD_KINDS, 'transfer', 'expense')).toBe(1);
    expect(directionBetween(RECORD_KINDS, 'income', 'income')).toBeNull();
  });

  it('applies rubber-band resistance only at unavailable edges', () => {
    expect(resolveSwipeOffset({ dx: -90, canGoPrevious: false, canGoNext: true })).toBe(-90);
    expect(resolveSwipeOffset({ dx: 90, canGoPrevious: true, canGoNext: false })).toBe(90);

    const resistedRight = resolveSwipeOffset({ dx: 120, canGoPrevious: false, canGoNext: true });
    expect(resistedRight).toBeGreaterThan(0);
    expect(resistedRight).toBeLessThan(25);

    const resistedLeft = resolveSwipeOffset({ dx: -120, canGoPrevious: true, canGoNext: false });
    expect(resistedLeft).toBeLessThan(0);
    expect(resistedLeft).toBeGreaterThan(-25);

    expect(rubberBand(0)).toBe(0);
    expect(rubberBand(10_000, 56)).toBeLessThan(56);
  });

  it('computes velocity with an 8ms floor', () => {
    expect(computeVelocity(-16, 16)).toBe(-1000);
    expect(computeVelocity(16, 2)).toBe(2000);
  });

  it('commits on distance or aligned flick and cancels on flick-back or boundary', () => {
    // Distance threshold commits when resting (velocity 0).
    expect(
      shouldCommitSwipe({
        dx: -100,
        velocity: 0,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: true,
      }),
    ).toBe(-1);
    expect(
      shouldCommitSwipe({
        dx: 100,
        velocity: 0,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: true,
      }),
    ).toBe(1);

    // Fast flick commits below distance threshold.
    expect(
      shouldCommitSwipe({
        dx: -24,
        velocity: -600,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: true,
      }),
    ).toBe(-1);

    // Tiny tap-like movement never commits even if fast.
    expect(
      shouldCommitSwipe({
        dx: -10,
        velocity: -900,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: true,
      }),
    ).toBe(0);

    // Flick back cancels even past distance threshold.
    expect(
      shouldCommitSwipe({
        dx: -140,
        velocity: 350,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: true,
      }),
    ).toBe(0);

    // Unavailable boundary never commits.
    expect(
      shouldCommitSwipe({
        dx: 150,
        velocity: 800,
        distanceThreshold: 90,
        canGoPrevious: false,
        canGoNext: true,
      }),
    ).toBe(0);
    expect(
      shouldCommitSwipe({
        dx: -150,
        velocity: -800,
        distanceThreshold: 90,
        canGoPrevious: true,
        canGoNext: false,
      }),
    ).toBe(0);
  });
});
