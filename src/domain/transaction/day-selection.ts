// Plain day-picking helpers for the Transactions calendar, with no Effect
// import (ADR 0004).

import { addDays } from '../schedule/recurrence';

// The days picked after dragging from `anchor` to `current`. The drag adds the
// days it covers, or removes them when it began on a picked day.
export const dragDays = (
  picked: ReadonlyArray<string>,
  anchor: string,
  current: string,
): ReadonlyArray<string> => {
  const [from, to] = anchor <= current ? [anchor, current] : [current, anchor];
  const next = new Set(picked);
  const removing = next.has(anchor);
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (removing) {
      next.delete(day);
    } else {
      next.add(day);
    }
  }
  return [...next].sort((a, b) => a.localeCompare(b));
};
