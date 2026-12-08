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
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@ui-sdk/solid/menu';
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
import { For, Show, createEffect } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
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
  ChevronDownIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../../presentation/components/money-input';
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
        if (page().accounts.some((a) => !a.archived)) {
          vm.openNew();
        }
        void navigate({ search: {}, replace: true });
      }
    },
  );

  return (
    <div class="flex flex-col gap-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <h1 class="text-2xl font-semibold">Subscriptions</h1>
          <HelpTooltip label="About subscriptions">
            Recorded as an Expense on each due date at midnight in Jakarta.
          </HelpTooltip>
        </div>
        <Button
          data-variant="solid"
          disabled={page().accounts.every((a) => a.archived)}
          onClick={() => vm.openNew()}
          class="w-full sm:w-auto"
        >
          <PlusIcon />
          Add subscription
        </Button>
      </div>
      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <Show when={page().subscriptions.length > 0} fallback={<p>No Subscriptions yet.</p>}>
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={page().subscriptions}>
            {(subscription) => {
              const paused = () => isSubscriptionPaused(subscription, page().today);
              const indefinitelyPaused = () => isIndefinitelyPaused(subscription);
              return (
                <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="flex flex-wrap items-center gap-1.5">
                      <span class="truncate font-medium">{subscription.name}</span>
                      <Show when={paused()}>
                        <span class="rounded bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
                          {indefinitelyPaused()
                            ? 'Paused'
                            : `Paused until ${longDate(subscription.pausedUntil ?? '')}`}
                        </span>
                      </Show>
                      <Show when={subscription.end !== null}>
                        <span class="rounded bg-(--ui-muted) px-1.5 py-0.5 text-[11px] text-(--ui-muted-foreground)">
                          Ends {longDate(subscription.end ?? '')}
                        </span>
                      </Show>
                    </span>
                    <span class="break-words text-xs text-(--ui-muted-foreground)">
                      {describeFrequency(subscription.frequency)} ·{' '}
                      {vm.accountNamed(subscription.accountId)?.name} ·{' '}
                      {indefinitelyPaused()
                        ? 'paused until resumed'
                        : subscription.nextDue
                          ? `next ${longDate(subscription.nextDue)}`
                          : 'ended'}
                    </span>
                  </span>
                  <span class="shrink-0 font-medium tabular-nums">
                    {formatMoney(subscription.charge, subscription.currency)}
                  </span>
                  <div class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                    <Menu>
                      <MenuTrigger disabled={vm.pending()}>
                        Schedule
                        <ChevronDownIcon class="size-3.5" />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <Show
                          when={paused()}
                          fallback={
                            <>
                              <MenuItem
                                onSelect={() => void vm.setPause(subscription, pauseForMonths(1))}
                              >
                                Pause for 1 month
                              </MenuItem>
                              <MenuItem
                                onSelect={() => void vm.setPause(subscription, pauseForMonths(3))}
                              >
                                Pause for 3 months
                              </MenuItem>
                              <MenuItem
                                onSelect={() =>
                                  void vm.setPause(subscription, INDEFINITE_PAUSE_DATE)
                                }
                              >
                                Pause until resumed
                              </MenuItem>
                            </>
                          }
                        >
                          <MenuItem onSelect={() => void vm.setPause(subscription, null)}>
                            Resume now
                          </MenuItem>
                        </Show>
                        <Show
                          when={
                            subscription.nextDue !== null &&
                            subscription.end !== subscription.nextDue
                          }
                        >
                          <MenuSeparator />
                          <MenuItem onSelect={() => void vm.endAfterNext(subscription)}>
                            End after next charge ({longDate(subscription.nextDue ?? '')})
                          </MenuItem>
                        </Show>
                      </MenuContent>
                    </Menu>
                    <Button disabled={vm.pending()} onClick={() => vm.openEdit(subscription)}>
                      <PencilIcon />
                      Edit
                    </Button>
                    <Button disabled={vm.pending()} onClick={() => vm.openDelete(subscription)}>
                      <TrashIcon />
                      Delete
                    </Button>
                  </div>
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
              <Input required maxlength={80} defaultValue={vm.edited()?.name ?? ''} />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Pay from</FieldLabel>
              <Select
                name="accountId"
                required
                placeholder="Choose an Account"
                defaultValue={vm.edited()?.accountId}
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
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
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
              <AlertDialogClose>Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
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
