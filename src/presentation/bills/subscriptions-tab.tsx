import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { For, Show, createMemo } from 'solid-js';
import type { Accessor } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { describeFrequency, occurrence } from '../../domain/schedule/recurrence';
import {
  INDEFINITE_PAUSE_DATE,
  isIndefinitelyPaused,
  isSubscriptionPaused,
} from '../../domain/subscription/subscription';
import { AccountBadge } from '../components/account-badge';
import { FormMessage } from '../components/form-message';
import {
  MoreHorizontalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RepeatIcon,
  TrashIcon,
} from '../components/icons';
import { usePrivacy } from '../components/privacy-context';
import { EmptyState, StatusPill } from '../components/ui-primitives';
import type { getSubscriptionsPage } from '../subscriptions/subscriptions.functions';
import type { createSubscriptionsViewModel } from '../subscriptions/subscriptions.view-model';
import { SubscriptionSheet } from './subscription-sheet';

type SubscriptionsPageData = Awaited<ReturnType<typeof getSubscriptionsPage>>;
type SubscriptionsViewModel = ReturnType<typeof createSubscriptionsViewModel>;

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

export function SubscriptionsTab(props: {
  page: Accessor<SubscriptionsPageData>;
  vm: SubscriptionsViewModel;
}) {
  const privacy = usePrivacy();
  const pauseForMonths = (months: number) =>
    occurrence(props.page().today, { unit: 'month', every: months }, 1);

  const summary = createMemo(() => {
    let activeCount = 0;
    let pausedCount = 0;
    const monthlyTotals = new Map<Currency, number>();
    for (const sub of props.page().subscriptions) {
      if (isSubscriptionPaused(sub, props.page().today)) {
        pausedCount += 1;
        continue;
      }
      if (sub.nextDue !== null) {
        activeCount += 1;
        const perMonth =
          sub.frequency.unit === 'month'
            ? sub.charge / sub.frequency.every
            : sub.frequency.unit === 'year'
              ? sub.charge / (sub.frequency.every * 12)
              : sub.frequency.unit === 'week'
                ? (sub.charge * 4.33) / sub.frequency.every
                : (sub.charge * 30) / sub.frequency.every;
        monthlyTotals.set(
          sub.currency,
          (monthlyTotals.get(sub.currency) ?? 0) + Math.round(perMonth),
        );
      }
    }
    const monthlyText =
      monthlyTotals.size === 0
        ? formatMoney(0, 'IDR')
        : [...monthlyTotals.entries()]
            .map(([currency, amount]) => formatMoney(amount, currency))
            .join(' + ');
    return { activeCount, pausedCount, monthlyText };
  });

  return (
    <div class="flex flex-col gap-6">
      <FormMessage error={props.vm.editing() || props.vm.deleting() ? '' : props.vm.error()} />

      <div class={props.page().subscriptions.length > 0 ? 'finn-split' : undefined}>
        <Show when={props.page().subscriptions.length > 0}>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            <div class="finn-card col-span-2 flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:col-span-1 lg:col-span-2 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">
                Estimated monthly total
              </span>
              <span class="money text-base leading-snug wrap-anywhere sm:text-lg">
                {privacy.mask(summary().monthlyText)}
              </span>
            </div>
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Active</span>
              <span class="money text-base text-(--finn-positive) sm:text-lg">
                {summary().activeCount}
              </span>
            </div>
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Paused</span>
              <span class="money text-base sm:text-lg">{summary().pausedCount}</span>
            </div>
          </div>
        </Show>

        <Show
          when={props.page().subscriptions.length > 0}
          fallback={
            <EmptyState
              icon={<RepeatIcon class="size-5" />}
              title="No Subscriptions yet"
              description="Track recurring services like Spotify, cloud storage, or memberships with automatic tax and due-date posting."
              action={
                <Button
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  onClick={() => props.vm.openNew()}
                >
                  <PlusIcon class="size-4" />
                  Add subscription
                </Button>
              }
            />
          }
        >
          <ul class="finn-split-main finn-card flex min-w-0 flex-col divide-y divide-(--ui-border) overflow-hidden">
            <For each={props.page().subscriptions}>
              {(subscription) => {
                const paused = () => isSubscriptionPaused(subscription, props.page().today);
                const indefinitelyPaused = () => isIndefinitelyPaused(subscription);
                const account = () => props.vm.accountNamed(subscription.accountId);
                return (
                  <li class="flex items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-(--ui-background)/70 sm:gap-3 sm:px-4 sm:py-3.5">
                    <AccountBadge
                      preset={account()?.preset}
                      icon={account()?.icon ?? 'wallet'}
                      color={account()?.color ?? '#475569'}
                    />
                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="truncate text-sm font-semibold">{subscription.name}</span>
                        <Show when={paused()}>
                          <StatusPill tone="warning">
                            {indefinitelyPaused()
                              ? 'Paused'
                              : `Paused until ${longDate(subscription.pausedUntil ?? '')}`}
                          </StatusPill>
                        </Show>
                        <Show when={subscription.end !== null}>
                          <StatusPill>Ends {longDate(subscription.end ?? '')}</StatusPill>
                        </Show>
                      </div>
                      <span class="break-words text-xs text-(--ui-muted-foreground)">
                        {describeFrequency(subscription.frequency)} ·{' '}
                        {account()?.name ?? 'Deleted account'} ·{' '}
                        {indefinitelyPaused()
                          ? 'paused until resumed'
                          : subscription.nextDue
                            ? `next ${longDate(subscription.nextDue)}`
                            : 'ended'}
                      </span>
                    </div>
                    <span class="money shrink-0 text-sm">
                      {privacy.money(subscription.charge, subscription.currency)}
                    </span>
                    <Menu>
                      <MenuTrigger
                        aria-label={`Actions for ${subscription.name}`}
                        disabled={props.vm.pending()}
                        class="-me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                      >
                        <MoreHorizontalIcon class="size-4" />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <MenuItem onSelect={() => props.vm.openEdit(subscription)}>
                          <MenuItemIcon>
                            <PencilIcon />
                          </MenuItemIcon>
                          Edit
                        </MenuItem>
                        <MenuSeparator />
                        <Show
                          when={paused()}
                          fallback={
                            <>
                              <MenuItem
                                onSelect={() =>
                                  void props.vm.setPause(subscription, pauseForMonths(1))
                                }
                              >
                                <MenuItemIcon>
                                  <PauseIcon />
                                </MenuItemIcon>
                                Pause for 1 month
                              </MenuItem>
                              <MenuItem
                                onSelect={() =>
                                  void props.vm.setPause(subscription, pauseForMonths(3))
                                }
                              >
                                <MenuItemIcon>
                                  <PauseIcon />
                                </MenuItemIcon>
                                Pause for 3 months
                              </MenuItem>
                              <MenuItem
                                onSelect={() =>
                                  void props.vm.setPause(subscription, INDEFINITE_PAUSE_DATE)
                                }
                              >
                                <MenuItemIcon>
                                  <PauseIcon />
                                </MenuItemIcon>
                                Pause until resumed
                              </MenuItem>
                            </>
                          }
                        >
                          <MenuItem onSelect={() => void props.vm.setPause(subscription, null)}>
                            <MenuItemIcon>
                              <PlayIcon />
                            </MenuItemIcon>
                            Resume now
                          </MenuItem>
                        </Show>
                        <Show
                          when={
                            subscription.nextDue !== null &&
                            subscription.end !== subscription.nextDue
                          }
                        >
                          <MenuItem onSelect={() => props.vm.openEndAfterNext(subscription)}>
                            End after next charge ({longDate(subscription.nextDue ?? '')})
                          </MenuItem>
                        </Show>
                        <MenuSeparator />
                        <MenuItem
                          class="text-(--finn-danger)"
                          onSelect={() => props.vm.openDelete(subscription)}
                        >
                          <MenuItemIcon>
                            <TrashIcon />
                          </MenuItemIcon>
                          Delete
                        </MenuItem>
                      </MenuContent>
                    </Menu>
                  </li>
                );
              }}
            </For>
          </ul>
        </Show>
      </div>

      <SubscriptionSheet
        vm={props.vm}
        categories={props.page().categories}
        today={props.page().today}
      />

      <AlertDialog
        open={props.vm.ending() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closeEndAfterNext();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>End {props.vm.ending()?.name} after next charge?</AlertDialogTitle>
            <AlertDialogDescription>
              {props.vm.ending()?.nextDue
                ? `Finn will post the charge on ${longDate(props.vm.ending()?.nextDue ?? '')} and stop after that.`
                : 'Finn will stop scheduling future charges.'}
            </AlertDialogDescription>
            <FormMessage error={props.vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={props.vm.pending()}
                onClick={() => void props.vm.confirmEndAfterNext()}
              >
                Schedule end
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={props.vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closeDelete();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Delete {props.vm.deleting()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Finn stops recording it. The Expenses it already recorded stay.
            </AlertDialogDescription>
            <FormMessage error={props.vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={props.vm.pending()}
                onClick={() => props.vm.confirmDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
