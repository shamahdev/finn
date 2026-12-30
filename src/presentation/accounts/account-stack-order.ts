// Pure ordering and slot math for the Home account card stack.
// Persistent order lists sortOrder 0 first (front card, bottom of stack) down
// to the backmost strip (top of stack).

export const DEFAULT_STRIP_STEP = 56;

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

// Returns visual top-to-bottom order: back strips first, front card last.
// Picking a temporary front account moves only that card to the bottom and
// keeps every other card in its existing relative order.
export function stackDisplayOrder<T extends { readonly id: string }>(
  persistentAccounts: ReadonlyArray<T>,
  frontAccountId: string | null,
): ReadonlyArray<T> {
  const reversed = [...persistentAccounts].reverse();
  if (reversed.length <= 1 || !frontAccountId) {
    return reversed;
  }
  const pickedIndex = reversed.findIndex((account) => account.id === frontAccountId);
  if (pickedIndex === -1 || pickedIndex === reversed.length - 1) {
    return reversed;
  }
  const [picked] = reversed.splice(pickedIndex, 1);
  if (picked) {
    reversed.push(picked);
  }
  return reversed;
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
  stripStep: number,
  count: number,
): number {
  if (count <= 1 || stripStep <= 0) {
    return Math.max(0, fromIndex);
  }
  const raw = fromIndex + Math.round(dy / stripStep);
  return Math.max(0, Math.min(count - 1, raw));
}

export function computeSiblingShift(
  index: number,
  fromIndex: number,
  targetIndex: number,
  stripStep: number,
): number {
  if (index === fromIndex || fromIndex === targetIndex) {
    return 0;
  }
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) {
    return -stripStep;
  }
  if (targetIndex < fromIndex && index >= targetIndex && index < fromIndex) {
    return stripStep;
  }
  return 0;
}

export function clampDragOffset(
  dy: number,
  fromIndex: number,
  count: number,
  stripStep: number,
  elastic: (overshoot: number) => number,
): number {
  const minDy = -fromIndex * stripStep;
  const maxDy = (count - 1 - fromIndex) * stripStep;
  if (dy < minDy) {
    return minDy + elastic(dy - minDy);
  }
  if (dy > maxDy) {
    return maxDy + elastic(dy - maxDy);
  }
  return dy;
}
