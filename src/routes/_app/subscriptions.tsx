import { createFileRoute } from '@tanstack/solid-router';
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
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { For, Show, createEffect, createMemo } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { describeFrequency, occurrence } from '../../domain/schedule/recurrence';
import {
  INDEFINITE_PAUSE_DATE,
  isIndefinitelyPaused,
  isSubscriptionPaused,
} from '../../domain/subscription/subscription';
import { AccountBadge } from '../../presentation/components/account-badge';
import { CategorySelect } from '../../presentation/components/category-select';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FrequencyField } from '../../presentation/components/frequency-field';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  MoreHorizontalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RepeatIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../../presentation/components/money-input';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';
import { getSubscriptionsPage } from '../../presentation/subscriptions/subscriptions.functions';
import { createSubscriptionsViewModel } from '../../presentation/subscriptions/subscriptions.view-model';

type QuickCreateSearch = {
  new?: '1';
};

export const Route = createFileRoute('/_app/subscriptions')({
  validateSearch: (search: { new?: unknown }): QuickCreateSearch =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  head: () => ({ meta: [{ title: 'Subscriptions · Finn' }] }),
  loader: () => getSubscriptionsPage(),
  component: Subscriptions,
});

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

function Subscriptions() {
  const page = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createSubscriptionsViewModel(page);
  const pauseForMonths = (months: number) =>
    occurrence(page().today, { unit: 'month', every: months }, 1);

  createEffect(
    () => search().new,
    (requested) => {
      if (requested === '1') {
        vm.openNew();
        void navigate({ search: {}, replace: true });
      }
    },
  );

  const summary = createMemo(() => {
    let activeCount = 0;
    let pausedCount = 0;
    const monthlyTotals = new Map<Currency, number>();
    for (const sub of page().subscriptions) {
      if (isSubscriptionPaused(sub, page().today)) {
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
      <PageHeader
        title="Subscriptions"
        badge={
          <HelpTooltip label="About subscriptions">
            Recorded as an Expense on each due date at midnight in Jakarta.
          </HelpTooltip>
        }
        subtitle="Recurring expenses that post automatically on each due date."
        actions={
          <Button
            data-variant="accent"
            onClick={() => vm.openNew()}
            class="h-10 w-full rounded-full px-4 sm:w-auto"
          >
            <PlusIcon class="size-4" />
            Add subscription
          </Button>
        }
      />
      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <Show when={page().subscriptions.length > 0}>
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              Estimated monthly total
            </span>
            <span class="truncate font-display text-xl font-bold tabular-nums">
              {summary().monthlyText}
            </span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Active</span>
            <span class="font-display text-xl font-bold text-(--finn-positive) tabular-nums">
              {summary().activeCount}
            </span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Paused</span>
            <span class="font-display text-xl font-bold tabular-nums">{summary().pausedCount}</span>
          </div>
        </div>
      </Show>

      <Show
        when={page().subscriptions.length > 0}
        fallback={
          <EmptyState
            icon={<RepeatIcon class="size-5" />}
            title="No Subscriptions yet"
            description="Track recurring services like Spotify, cloud storage, or memberships with automatic tax and due-date posting."
            action={
              <Button data-variant="accent" class="rounded-full" onClick={() => vm.openNew()}>
                <PlusIcon class="size-4" />
                Add subscription
              </Button>
            }
          />
        }
      >
        <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={page().subscriptions}>
            {(subscription) => {
              const paused = () => isSubscriptionPaused(subscription, page().today);
              const indefinitelyPaused = () => isIndefinitelyPaused(subscription);
              const account = () => vm.accountNamed(subscription.accountId);
              return (
                <li class="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-(--ui-background)/70">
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
                      {describeFrequency(subscription.frequency)} · {account()?.name} ·{' '}
                      {indefinitelyPaused()
                        ? 'paused until resumed'
                        : subscription.nextDue
                          ? `next ${longDate(subscription.nextDue)}`
                          : 'ended'}
                    </span>
                  </div>
                  <span class="shrink-0 text-sm font-semibold tabular-nums">
                    {formatMoney(subscription.charge, subscription.currency)}
                  </span>
                  <Menu>
                    <MenuTrigger
                      aria-label={`Actions for ${subscription.name}`}
                      disabled={vm.pending()}
                      class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                    >
                      <MoreHorizontalIcon class="size-4" />
                    </MenuTrigger>
                    <MenuContent align="end">
                      <MenuItem onSelect={() => vm.openEdit(subscription)}>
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
                              onSelect={() => void vm.setPause(subscription, pauseForMonths(1))}
                            >
                              <MenuItemIcon>
                                <PauseIcon />
                              </MenuItemIcon>
                              Pause for 1 month
                            </MenuItem>
                            <MenuItem
                              onSelect={() => void vm.setPause(subscription, pauseForMonths(3))}
                            >
                              <MenuItemIcon>
                                <PauseIcon />
                              </MenuItemIcon>
                              Pause for 3 months
                            </MenuItem>
                            <MenuItem
                              onSelect={() => void vm.setPause(subscription, INDEFINITE_PAUSE_DATE)}
                            >
                              <MenuItemIcon>
                                <PauseIcon />
                              </MenuItemIcon>
                              Pause until resumed
                            </MenuItem>
                          </>
                        }
                      >
                        <MenuItem onSelect={() => void vm.setPause(subscription, null)}>
                          <MenuItemIcon>
                            <PlayIcon />
                          </MenuItemIcon>
                          Resume now
                        </MenuItem>
                      </Show>
                      <Show
                        when={
                          subscription.nextDue !== null && subscription.end !== subscription.nextDue
                        }
                      >
                        <MenuItem onSelect={() => void vm.endAfterNext(subscription)}>
                          End after next charge ({longDate(subscription.nextDue ?? '')})
                        </MenuItem>
                      </Show>
                      <MenuSeparator />
                      <MenuItem
                        class="text-(--finn-danger)"
                        onSelect={() => vm.openDelete(subscription)}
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

      <Dialog
        open={vm.editing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeEdit();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.save(event.currentTarget);
            }}
          >
            <DialogTitle>{vm.edited() ? 'Edit subscription' : 'Add subscription'}</DialogTitle>
            <Show when={vm.edited()}>
              <DialogDescription>
                Changes apply to the next postings. Expenses already recorded keep their amounts.
              </DialogDescription>
            </Show>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input
                required
                maxlength={80}
                placeholder="e.g. Spotify"
                defaultValue={vm.edited()?.name ?? ''}
              />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Pay from</FieldLabel>
              <Select
                name="accountId"
                required
                placeholder="Choose an Account"
                defaultValue={vm.edited()?.accountId ?? vm.accountChoices()[0]?.id}
              >
                <SelectTrigger class="w-full">
                  <SelectValueIcon />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <For each={vm.accountChoices()}>
                    {(account) => (
                      <SelectItem value={account.id}>
                        <SelectItemIcon>
                          <AccountBadge
                            size="sm"
                            preset={account.preset}
                            icon={account.icon}
                            color={account.color}
                          />
                        </SelectItemIcon>
                        {account.name} ({account.currency})
                      </SelectItem>
                    )}
                  </For>
                </SelectContent>
              </Select>
              <FieldError match="valueMissing">Choose an Account.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Category</FieldLabel>
              <CategorySelect
                categories={page().categories}
                kind="expense"
                name="categoryId"
                required
                placeholder="Choose one"
                defaultValue={vm.edited()?.categoryId}
              />
              <FieldError match="valueMissing">Choose a Category.</FieldError>
            </Field>
            <CurrencyMoneyInput
              name="basePrice"
              label="Base price"
              help="A USD price paid from an IDR Account is converted at the Exchange rate on its due date."
              required
              min={0}
              currency={vm.currency()}
              onCurrencyChange={(next) => vm.setCurrency(next)}
              defaultMinorUnits={vm.edited()?.basePrice}
            />
            <Show when={vm.currency()} keyed>
              {(currency) => (
                <>
                  <Field>
                    <FieldLabelWithHelp label="Tax" help="Indonesian VAT (PPN) is 11%." />
                    <SegmentedControl
                      value={vm.taxKind()}
                      onValueChange={(next) => next && vm.setTaxKind(next)}
                    >
                      <SegmentedControlIndicator />
                      <SegmentedControlItem value="percent">Percentage</SegmentedControlItem>
                      <SegmentedControlItem value="fixed">Fixed amount</SegmentedControlItem>
                    </SegmentedControl>
                  </Field>
                  <Show
                    when={vm.taxKind() === 'percent'}
                    fallback={
                      <Field>
                        <MoneyInput
                          name="taxAmount"
                          ariaLabel="Tax amount"
                          min={0}
                          currency={currency}
                          defaultMinorUnits={(() => {
                            const tax = vm.edited()?.tax;
                            return tax?.kind === 'fixed' ? tax.amount : 0;
                          })()}
                        />
                      </Field>
                    }
                  >
                    <Field>
                      <NumberInput
                        name="taxPercent"
                        min={0}
                        max={100}
                        step={0.01}
                        locale="id-ID"
                        format={{ style: 'unit', unit: 'percent', maximumFractionDigits: 2 }}
                        defaultValue={(() => {
                          const tax = vm.edited()?.tax;
                          return tax?.kind === 'percent' ? tax.basisPoints / 100 : 11;
                        })()}
                      >
                        <NumberInputGroup class="w-full">
                          <NumberInputControl aria-label="Tax percentage" class="w-full" />
                        </NumberInputGroup>
                      </NumberInput>
                    </Field>
                  </Show>
                </>
              )}
            </Show>
            <Show when={vm.editing()} keyed>
              {(state) => (
                <FrequencyField
                  defaultFrequency={state === 'new' ? { unit: 'month', every: 1 } : state.frequency}
                />
              )}
            </Show>
            <DateField
              name="start"
              label="First due date"
              help="Due dates are recorded from today on. Earlier ones are not backfilled."
              required
              defaultValue={vm.edited()?.start ?? page().today}
            />
            <DateField
              name="end"
              label="End date (optional)"
              defaultValue={vm.edited()?.end ?? ''}
            />
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2 pt-1">
              <DialogClose class="rounded-full">Cancel</DialogClose>
              <Button
                type="submit"
                data-variant="accent"
                class="rounded-full px-5"
                disabled={vm.pending()}
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeDelete();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Delete {vm.deleting()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Finn stops recording it. The Expenses it already recorded stay.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="rounded-full">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="rounded-full px-5"
                disabled={vm.pending()}
                onClick={() => vm.confirmDelete()}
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
