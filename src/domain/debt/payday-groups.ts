// Plain grouping with no Effect import (ADR 0004).

import { periodLabel, periodOf } from '../period/period';

export type Group<T> = {
  readonly key: string;
  readonly label: string;
  readonly items: ReadonlyArray<T>;
};

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

// Each item sits under the latest Payday on or before its due date. Without
// any Payday, items are grouped by Period instead.
export const groupByPayday = <T extends { readonly dueDate: string }>(
  items: ReadonlyArray<T>,
  paydays: ReadonlyArray<string>,
  periodStartDay: number,
): ReadonlyArray<Group<T>> => {
  const sortedPaydays = [...new Set(paydays)].sort();
  const groups = new Map<string, { key: string; label: string; items: Array<T> }>();
  for (const item of [...items].sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
    let key: string;
    let label: string;
    if (sortedPaydays.length === 0) {
      const period = periodOf(item.dueDate, periodStartDay);
      key = period.key;
      label = `${periodLabel(period)} Period`;
    } else {
      const payday = sortedPaydays.filter((date) => date <= item.dueDate).at(-1);
      key = payday ?? '';
      label = payday ? `Payday ${longDate(payday)}` : 'Before the first Payday';
    }
    const group = groups.get(key) ?? { key, label, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
};
