import type { BillItem, BillStatus } from '../../domain/bills/bills-calendar';
import { ArrowRightIcon } from '../components/icons';
import { usePrivacy } from '../components/privacy-context';
import { StatusPill } from '../components/ui-primitives';

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const statusBadge = (status: BillStatus) => {
  switch (status) {
    case 'paid':
      return { label: 'Paid', tone: 'positive' as const };
    case 'overdue':
      return { label: 'Overdue', tone: 'danger' as const };
    case 'paused':
      return { label: 'Paused', tone: 'neutral' as const };
    case 'upcoming':
      return { label: 'Upcoming', tone: 'warning' as const };
  }
};

export function BillRow(props: { bill: BillItem; onManage: () => void }) {
  const privacy = usePrivacy();
  const badge = () => statusBadge(props.bill.status);

  return (
    <li class="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-(--ui-background)/70 sm:gap-3 sm:px-4 sm:py-3.5">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="truncate text-sm font-semibold">{props.bill.title}</span>
          <StatusPill tone={badge().tone}>{badge().label}</StatusPill>
        </div>
        <span class="text-xs text-(--ui-muted-foreground)">
          {shortDate(props.bill.date)} · {props.bill.subtitle}
        </span>
      </div>
      <div class="flex items-center gap-3">
        <span class="money text-sm">{privacy.money(props.bill.amount, props.bill.currency)}</span>
        <button
          type="button"
          aria-label={`Manage ${props.bill.title}`}
          onClick={() => props.onManage()}
          class="-me-1.5 inline-flex size-8 items-center justify-center rounded-full text-(--ui-muted-foreground) transition-[transform,background-color,color] duration-150 ease-(--ease-out) hover:bg-(--ui-muted) hover:text-(--ui-foreground) active:scale-97 motion-reduce:transition-colors motion-reduce:active:scale-100"
        >
          <ArrowRightIcon class="size-4" />
        </button>
      </div>
    </li>
  );
}
