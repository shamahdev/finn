// Pure ordering and slot math for the Home account card stack.
// Persistent order lists sortOrder 0 first (front card, bottom of stack) down
// to the backmost card (top of stack).

export const CARD_PEEK_PX = 64;
export const CARD_HOVER_LIFT_PX = 8;

export function applyPersistentOrder<T extends { readonly id: string }>(
  accounts: ReadonlyArray<T>,
  orderedIds: ReadonlyArray<string> | null,
): ReadonlyArray<T> {
  if (!orderedIds || orderedIds.length === 0) {
    return accounts;
  }
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const result: Array<T> = [];
  const seen = new Set<string>();
  for (const id of orderedIds) {
    const account = byId.get(id);
    if (account && !seen.has(id)) {
      seen.add(id);
      result.push(account);
    }
  }
  for (const account of accounts) {
    if (!seen.has(account.id)) {
      result.push(account);
    }
  }
  return result;
}

// Visual top-to-bottom order: backmost card first, front card (sortOrder 0) last.
export function stackDisplayOrder<T>(persistentAccounts: ReadonlyArray<T>): Array<T> {
  return [...persistentAccounts].reverse();
}

export function moveItem<T>(items: ReadonlyArray<T>, fromIndex: number, toIndex: number): Array<T> {
  const next = [...items];
  if (
    fromIndex < 0 ||
    fromIndex >= next.length ||
    toIndex < 0 ||
    toIndex >= next.length ||
    fromIndex === toIndex
  ) {
    return next;
  }
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

// Converts visual top-to-bottom IDs back to persistent sortOrder (0 = front/bottom).
export function visualToPersistentOrder<T extends string>(visualIds: ReadonlyArray<T>): Array<T> {
  return [...visualIds].reverse();
}

export function computeTargetSlot(
  fromIndex: number,
  dy: number,
  step: number,
  count: number,
): number {
  if (count <= 1 || step <= 0) {
    return Math.max(0, fromIndex);
  }
  const raw = fromIndex + Math.round(dy / step);
  return Math.max(0, Math.min(count - 1, raw));
}

export function computeSiblingShift(
  index: number,
  fromIndex: number,
  targetIndex: number,
  step: number,
): number {
  if (index === fromIndex || fromIndex === targetIndex) {
    return 0;
  }
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) {
    return -step;
  }
  if (targetIndex < fromIndex && index >= targetIndex && index < fromIndex) {
    return step;
  }
  return 0;
}

// When a back card is clicked, it hovers up slightly in its own slot while cards
// in front of it slide down to uncover its full face. It never jumps to the front.
export function computePeekOffset(
  index: number,
  peekedIndex: number,
  count: number,
  expandGap: number,
  liftPx = CARD_HOVER_LIFT_PX,
): number {
  if (peekedIndex < 0 || peekedIndex >= count - 1) {
    return 0;
  }
  if (index === peekedIndex) {
    return -liftPx;
  }
  if (index > peekedIndex) {
    return expandGap;
  }
  return 0;
}

export function clampDragOffset(
  dy: number,
  fromIndex: number,
  count: number,
  step: number,
  elastic: (overshoot: number) => number,
): number {
  const minDy = -fromIndex * step;
  const maxDy = (count - 1 - fromIndex) * step;
  if (dy < minDy) {
    return minDy + elastic(dy - minDy);
  }
  if (dy > maxDy) {
    return maxDy + elastic(dy - maxDy);
  }
  return dy;
}
