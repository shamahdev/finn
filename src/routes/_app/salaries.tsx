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
import { For, Show, createEffect, createMemo } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { describeFrequency } from '../../domain/schedule/recurrence';
import { AccountBadge } from '../../presentation/components/account-badge';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FrequencyField } from '../../presentation/components/frequency-field';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  BanknoteIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput } from '../../presentation/components/money-input';
import { EmptyState, PageHeader } from '../../presentation/components/ui-primitives';
import { getSalariesPage } from '../../presentation/salaries/salaries.functions';
import { createSalariesViewModel } from '../../presentation/salaries/salaries.view-model';

type QuickCreateSearch = {
  new?: '1';
};

export const Route = createFileRoute('/_app/salaries')({
  validateSearch: (search: { new?: unknown }): QuickCreateSearch =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  head: () => ({ meta: [{ title: 'Salaries · Finn' }] }),
  loader: () => getSalariesPage(),
  component: Salaries,
});

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

function Salaries() {
  const page = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createSalariesViewModel(page);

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
    const totals = new Map<Currency, number>();
    let nextDate: string | null = null;
    for (const salary of page().salaries) {
      if (salary.nextPayday) {
        totals.set(salary.currency, (totals.get(salary.currency) ?? 0) + salary.amount);
        if (!nextDate || salary.nextPayday.date < nextDate) {
          nextDate = salary.nextPayday.date;
        }
      }
    }
    const totalText =
      totals.size === 0
        ? formatMoney(0, 'IDR')
        : [...totals.entries()]
            .map(([currency, amount]) => formatMoney(amount, currency))
            .join(' + ');
    return { totalText, nextDate };
  });

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Salaries"
        badge={
          <HelpTooltip label="About salaries">
            Recorded as an Income in Salary on each Payday at midnight in Jakarta.
          </HelpTooltip>
        }
        subtitle="Scheduled take-home pay that also groups upcoming Debt Installments by Payday."
        actions={
          <Button
            data-variant="accent"
            onClick={() => vm.openNew()}
            class="h-10 w-full rounded-full px-4 sm:w-auto"
          >
            <PlusIcon class="size-4" />
            Add salary
          </Button>
        }
      />
      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <Show when={page().salaries.length > 0}>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              Active scheduled take-home
            </span>
            <span class="truncate font-display text-xl font-bold text-(--finn-positive) tabular-nums">
              {summary().totalText}
            </span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Next Payday</span>
            <span class="font-display text-xl font-bold">
              {summary().nextDate ? longDate(summary().nextDate ?? '') : 'None scheduled'}
            </span>
          </div>
        </div>
      </Show>

      <Show
        when={page().salaries.length > 0}
        fallback={
          <EmptyState
            icon={<BanknoteIcon class="size-5" />}
            title="No Salaries yet"
            description="Add your payday schedule to post income automatically and see which payday funds each debt installment."
            action={
              <Button data-variant="accent" class="rounded-full" onClick={() => vm.openNew()}>
                <PlusIcon class="size-4" />
                Add salary
              </Button>
            }
          />
        }
      >
        <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={page().salaries}>
            {(salary) => {
              const account = () => vm.accountNamed(salary.accountId);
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
                      {describeFrequency(salary.frequency)} · {account()?.name} ·{' '}
                      {salary.nextPayday
                        ? `next Payday ${longDate(salary.nextPayday.date)}`
                        : 'ended'}
                    </span>
                  </div>
                  <span class="shrink-0 text-sm font-semibold text-(--finn-positive) tabular-nums">
                    +{formatMoney(salary.amount, salary.currency)}
                  </span>
                  <Menu>
                    <MenuTrigger
                      aria-label={`Actions for ${salary.name}`}
                      disabled={vm.pending()}
                      class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                    >
                      <MoreHorizontalIcon class="size-4" />
                    </MenuTrigger>
                    <MenuContent align="end">
                      <MenuItem onSelect={() => vm.openEdit(salary)}>
                        <MenuItemIcon>
                          <PencilIcon />
                        </MenuItemIcon>
                        Edit
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem class="text-(--finn-danger)" onSelect={() => vm.openDelete(salary)}>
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
            <DialogTitle>{vm.edited() ? 'Edit salary' : 'Add salary'}</DialogTitle>
            <Show when={vm.edited()}>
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
                defaultValue={vm.edited()?.name ?? ''}
              />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Paid into</FieldLabel>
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
            </Field>
            <CurrencyMoneyInput
              name="amount"
              label="Take-home pay"
              help="The amount that reaches the Account, after tax."
              required
              min={0}
              currency={vm.currency()}
              onCurrencyChange={(next) => vm.setCurrency(next)}
              defaultMinorUnits={vm.edited()?.amount}
            />
            <Show when={vm.editing()} keyed>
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
              defaultValue={vm.edited()?.start ?? page().today}
            />
            <DateField
              name="end"
              label="End date (optional)"
              defaultValue={vm.edited()?.end ?? ''}
            />
            <Label class="flex items-center justify-between gap-3 rounded-xl bg-(--ui-background) px-3.5 py-2.5 text-sm">
              If on a weekend, move to the Friday before
              <Switch checked={vm.moveWeekend()} onCheckedChange={vm.setMoveWeekend}>
                <SwitchThumb />
              </Switch>
            </Label>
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
              Finn stops recording its Paydays. The Incomes it already recorded stay.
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
