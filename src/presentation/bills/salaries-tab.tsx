import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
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
import { describeFrequency } from '../../domain/schedule/recurrence';
import { AccountBadge } from '../components/account-badge';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { FormMessage } from '../components/form-message';
import {
  BanknoteIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';
import { MoneyInput } from '../components/money-input';
import { usePrivacy } from '../components/privacy-context';
import { EmptyState } from '../components/ui-primitives';
import type { getSalariesPage } from '../salaries/salaries.functions';
import type { createSalariesViewModel } from '../salaries/salaries.view-model';
import { SalarySheet } from './salary-sheet';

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
  const privacy = usePrivacy();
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
      <FormMessage
        error={
          props.vm.editing() || props.vm.deleting() || props.vm.payingEarly()
            ? ''
            : props.vm.error()
        }
      />

      <div class={props.page().salaries.length > 0 ? 'finn-split' : undefined}>
        <Show when={props.page().salaries.length > 0}>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">
                Estimated monthly take-home
              </span>
              <span class="money text-base leading-snug text-(--finn-positive) wrap-anywhere sm:text-lg">
                {privacy.mask(summary().totalText)}
              </span>
            </div>
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Next Payday</span>
              <span class="text-base font-semibold sm:text-lg">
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
          <ul class="finn-split-main finn-card flex min-w-0 flex-col divide-y divide-(--ui-border) overflow-hidden">
            <For each={props.page().salaries}>
              {(salary) => {
                const account = () => props.vm.accountNamed(salary.accountId);
                return (
                  <li class="flex items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-(--ui-background)/70 sm:gap-3 sm:px-4 sm:py-3.5">
                    <AccountBadge
                      preset={account()?.preset}
                      icon={account()?.icon ?? 'wallet'}
                      color={account()?.color ?? '#475569'}
                    />
                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span class="truncate text-sm font-semibold">{salary.name}</span>
                      <span class="break-words text-xs text-(--ui-muted-foreground)">
                        {describeFrequency(salary.frequency)} ·{' '}
                        {account()?.name ?? 'Deleted account'} ·{' '}
                        {salary.nextPayday
                          ? `next payday ${longDate(salary.nextPayday.date)}`
                          : 'ended'}
                      </span>
                    </div>
                    <span class="money shrink-0 text-sm text-(--finn-positive)">
                      {privacy.mask(`+${formatMoney(salary.amount, salary.currency)}`)}
                    </span>
                    <Menu>
                      <MenuTrigger
                        aria-label={`Actions for ${salary.name}`}
                        disabled={props.vm.pending()}
                        class="-me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                      >
                        <MoreHorizontalIcon class="size-4" />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <Show when={salary.nextPayday}>
                          <MenuItem onSelect={() => props.vm.openPayEarly(salary)}>
                            <MenuItemIcon>
                              <BanknoteIcon />
                            </MenuItemIcon>
                            Pay early
                          </MenuItem>
                        </Show>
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
      </div>

      <SalarySheet vm={props.vm} today={props.page().today} />

      <ActionSheet
        open={props.vm.payingEarly() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closePayEarly();
          }
        }}
      >
        <Show when={props.vm.payingEarly()} keyed>
          {(salary) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void props.vm.payEarly(event.currentTarget);
              }}
            >
              <ActionSheetTitle>Pay {salary.name} early</ActionSheetTitle>
              <ActionSheetDescription>
                Records an Income today in place of the Payday of this month, or of the next Payday
                if this month has none. A Salary can be paid once a month.
              </ActionSheetDescription>
              <Field>
                <FieldLabel>Amount received</FieldLabel>
                <MoneyInput
                  name="amount"
                  required
                  min={0}
                  currency={salary.currency}
                  defaultMinorUnits={salary.amount}
                />
                <FieldError match="valueMissing">Enter an amount.</FieldError>
              </Field>
              <FormMessage error={props.vm.error()} />
              <div class="flex justify-end gap-2 pt-1">
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={props.vm.pending()}
                >
                  Record
                </Button>
              </div>
            </form>
          )}
        </Show>
      </ActionSheet>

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
