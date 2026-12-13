import { Link } from '@tanstack/solid-router';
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
import { Label } from '@ui-sdk/solid/label';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show, createMemo } from 'solid-js';
import type { Accessor } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { describeFrequency } from '../../domain/schedule/recurrence';
import { AccountBadge } from '../components/account-badge';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FrequencyField } from '../components/frequency-field';
import {
  BanknoteIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';
import { CurrencyMoneyInput } from '../components/money-input';
import { EmptyState } from '../components/ui-primitives';
import type { getSalariesPage } from '../salaries/salaries.functions';
import type { createSalariesViewModel } from '../salaries/salaries.view-model';

type SalariesPageData = Awaited<ReturnType<typeof getSalariesPage>>;
type SalariesViewModel = ReturnType<typeof createSalariesViewModel>;

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function SalariesTab(props: { page: Accessor<SalariesPageData>; vm: SalariesViewModel }) {
  const summary = createMemo(() => {
    const monthlyTotals = new Map<Currency, number>();
    let nextDate: string | null = null;
    for (const salary of props.page().salaries) {
      if (salary.nextPayday) {
        const perMonth =
          salary.frequency.unit === 'month'
            ? salary.amount / salary.frequency.every
            : salary.frequency.unit === 'year'
              ? salary.amount / (salary.frequency.every * 12)
              : salary.frequency.unit === 'week'
                ? (salary.amount * 4.33) / salary.frequency.every
                : (salary.amount * 30) / salary.frequency.every;
        monthlyTotals.set(
          salary.currency,
          (monthlyTotals.get(salary.currency) ?? 0) + Math.round(perMonth),
        );
        if (!nextDate || salary.nextPayday.date < nextDate) {
          nextDate = salary.nextPayday.date;
        }
      }
    }
    const totalText =
      monthlyTotals.size === 0
        ? formatMoney(0, 'IDR')
        : [...monthlyTotals.entries()]
            .map(([currency, amount]) => formatMoney(amount, currency))
            .join(' + ');
    return { totalText, nextDate };
  });

  return (
    <div class="flex flex-col gap-6">
      <FormMessage error={props.vm.editing() || props.vm.deleting() ? '' : props.vm.error()} />

      <Show when={props.page().salaries.length > 0}>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              Estimated monthly take-home
            </span>
            <span class="truncate text-lg font-semibold text-(--finn-positive) tabular-nums">
              {summary().totalText}
            </span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Next Payday</span>
            <span class="text-lg font-semibold">
              {summary().nextDate ? longDate(summary().nextDate ?? '') : 'None scheduled'}
            </span>
          </div>
        </div>
      </Show>

      <Show
        when={props.page().salaries.length > 0}
        fallback={
          <EmptyState
            icon={<BanknoteIcon class="size-5" />}
            title="No Salaries yet"
            description="Add your payday schedule to record income automatically on each Payday."
            action={
              <Button
                data-variant="solid"
                class="h-9 rounded-full px-4"
                onClick={() => props.vm.openNew()}
              >
                <PlusIcon class="size-4" />
                Add salary
              </Button>
            }
          />
        }
      >
        <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={props.page().salaries}>
            {(salary) => {
              const account = () => props.vm.accountNamed(salary.accountId);
              return (
                <li class="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-(--ui-background)/70">
                  <AccountBadge
                    preset={account()?.preset}
                    icon={account()?.icon ?? 'wallet'}
                    color={account()?.color ?? '#475569'}
                  />
                  <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span class="truncate text-sm font-semibold">{salary.name}</span>
                    <span class="break-words text-xs text-(--ui-muted-foreground)">
                      {describeFrequency(salary.frequency)} · {account()?.name ?? 'Deleted account'}{' '}
                      ·{' '}
                      {salary.nextPayday
                        ? `next payday ${longDate(salary.nextPayday.date)}`
                        : 'ended'}
                    </span>
                  </div>
                  <span class="shrink-0 text-sm font-semibold text-(--finn-positive) tabular-nums">
                    +{formatMoney(salary.amount, salary.currency)}
                  </span>
                  <Menu>
                    <MenuTrigger
                      aria-label={`Actions for ${salary.name}`}
                      disabled={props.vm.pending()}
                      class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                    >
                      <MoreHorizontalIcon class="size-4" />
                    </MenuTrigger>
                    <MenuContent align="end">
                      <MenuItem onSelect={() => props.vm.openEdit(salary)}>
                        <MenuItemIcon>
                          <PencilIcon />
                        </MenuItemIcon>
                        Edit
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem
                        class="text-(--finn-danger)"
                        onSelect={() => props.vm.openDelete(salary)}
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
        open={props.vm.editing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closeEdit();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void props.vm.save(event.currentTarget);
            }}
          >
            <DialogTitle>{props.vm.edited() ? 'Edit salary' : 'Add salary'}</DialogTitle>
            <Show when={props.vm.edited()}>
              <DialogDescription>
                Changes apply to the next Paydays. Incomes already recorded keep their dates and
                amounts.
              </DialogDescription>
            </Show>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input
                required
                maxlength={80}
                placeholder="e.g. Monthly payroll"
                defaultValue={props.vm.edited()?.name ?? ''}
              />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Paid into</FieldLabel>
              <Show
                when={props.vm.accountChoices().length > 0}
                fallback={
                  <div class="flex flex-col gap-2 rounded-xl border border-(--ui-border) bg-(--ui-background) p-3 text-xs text-(--ui-muted-foreground)">
                    <span>Add an account before scheduling a salary.</span>
                    <div>
                      <Link
                        to="/"
                        search={{ newAccount: '1' }}
                        onClick={() => props.vm.closeEdit()}
                        class="inline-flex font-medium text-(--ui-foreground) underline"
                      >
                        Add account
                      </Link>
                    </div>
                  </div>
                }
              >
                <Select
                  name="accountId"
                  required
                  placeholder="Choose an account"
                  defaultValue={props.vm.edited()?.accountId ?? props.vm.accountChoices()[0]?.id}
                >
                  <SelectTrigger class="w-full">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={props.vm.accountChoices()}>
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
                <FieldError match="valueMissing">Choose an account.</FieldError>
              </Show>
            </Field>
            <CurrencyMoneyInput
              name="amount"
              label="Take-home pay"
              help="The amount that reaches the Account, after tax."
              required
              min={0}
              currency={props.vm.currency()}
              onCurrencyChange={(next) => props.vm.setCurrency(next)}
              defaultMinorUnits={props.vm.edited()?.amount}
            />
            <Show when={props.vm.editing()} keyed>
              {(state) => (
                <FrequencyField
                  defaultFrequency={state === 'new' ? { unit: 'month', every: 1 } : state.frequency}
                />
              )}
            </Show>
            <DateField
              name="start"
              label="First Payday"
              help="Paydays are recorded from today on. Earlier ones are not backfilled."
              required
              defaultValue={props.vm.edited()?.start ?? props.page().today}
            />
            <DateField
              name="end"
              label="End date (optional)"
              defaultValue={props.vm.edited()?.end ?? ''}
            />
            <Label class="flex items-center justify-between gap-3 rounded-xl bg-(--ui-background) px-3.5 py-2.5 text-sm">
              If on a weekend, move to the Friday before
              <Switch checked={props.vm.moveWeekend()} onCheckedChange={props.vm.setMoveWeekend}>
                <SwitchThumb />
              </Switch>
            </Label>
            <FormMessage error={props.vm.error()} />
            <div class="flex justify-end gap-2 pt-1">
              <DialogClose class="h-9 rounded-full px-4">Cancel</DialogClose>
              <Button
                type="submit"
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={props.vm.pending()}
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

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
              Finn stops recording its Paydays. The Incomes it already recorded stay.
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
