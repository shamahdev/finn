import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/solid/collapsible';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Menu, MenuContent, MenuItem, MenuItemIcon, MenuTrigger } from '@ui-sdk/solid/menu';
import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack } from '@ui-sdk/solid/progress';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { For, Show, createMemo } from 'solid-js';
import type { Accessor } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import { debtTitle, minimumDue, takesPartPayments } from '../../domain/debt/debt-terms';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { LenderBadge } from '../components/account-badge';
import { AccountPicker } from '../components/account-picker';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import {
  ChevronDownIcon,
  HandCoinsIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';
import { MoneyInput } from '../components/money-input';
import { usePrivacy } from '../components/privacy-context';
import { EmptyState, StatusPill } from '../components/ui-primitives';
import type { DebtView, DebtsPageData, createDebtsViewModel } from '../debts/debts.view-model';
import { DebtSheet } from './debt-sheet';

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

const totalText = (items: ReadonlyArray<{ amount: number; currency: Currency }>) => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.amount);
  }
  return totals.size === 0
    ? formatMoney(0, 'IDR')
    : [...totals.entries()].map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');
};

// A Debt repaid once: when the rest is due, and the least to pay by then.
const nextPart = (debt: DebtView) => {
  const next = takesPartPayments(debt)
    ? debt.installments.find((i) => i.paidBy === null)
    : undefined;
  return next && { dueDate: next.dueDate, minimum: minimumDue(debt, next.dueDate) };
};

const paidCount = (debt: DebtView) => debt.installments.filter((i) => i.paidBy !== null).length;

export function DebtsTab(props: {
  page: Accessor<DebtsPageData>;
  vm: ReturnType<typeof createDebtsViewModel>;
}) {
  const privacy = usePrivacy();
  const view = () => props.page().view;

  const summary = createMemo(() => {
    const active = view().debts.filter((debt) => debt.remaining > 0);
    return {
      remainingText: totalText(
        active.map((debt) => ({ amount: debt.remaining, currency: debt.currency })),
      ),
      activeCount: active.length,
      overdueCount: active.reduce((sum, debt) => sum + debt.overdue, 0),
    };
  });

  const dialogOpen = () =>
    props.vm.sheetOpen() || props.vm.paying() !== null || props.vm.deleting() !== null;

  return (
    <div class="flex flex-col gap-6">
      <FormMessage error={dialogOpen() ? '' : props.vm.error()} />

      <Show
        when={view().debts.length > 0}
        fallback={
          <EmptyState
            icon={<HandCoinsIcon class="size-5" />}
            title="No Debts yet"
            description="Add paylater plans, bank loans, or money you owe someone to track each Installment."
            action={
              <Button
                data-variant="solid"
                class="h-9 rounded-full px-4"
                onClick={() => props.vm.openAdd()}
              >
                <PlusIcon class="size-4" />
                Add debt
              </Button>
            }
          />
        }
      >
        <div class="finn-split">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            <div class="finn-card col-span-2 flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:col-span-1 lg:col-span-2 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Remaining debt</span>
              <span class="money text-base leading-snug wrap-anywhere sm:text-lg">
                {privacy.mask(summary().remainingText)}
              </span>
            </div>
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">Active debts</span>
              <span class="money text-base sm:text-lg">{summary().activeCount}</span>
            </div>
            <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
              <span class="text-xs font-medium text-(--ui-muted-foreground)">
                Overdue installments
              </span>
              <span
                class={`money text-base sm:text-lg ${summary().overdueCount > 0 ? 'text-(--finn-danger)' : ''}`}
              >
                {summary().overdueCount}
              </span>
            </div>
          </div>

          <section
            class={`flex min-w-0 flex-col gap-3 ${view().groups.length > 0 ? '' : 'finn-split-main'}`}
            aria-labelledby="debts-heading"
          >
            <h2 id="debts-heading" class="text-base font-semibold">
              All debts
            </h2>
            <div class="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-1">
              <For each={view().debts} keyed={(debt) => debt.id}>
                {(debt) => (
                  <article class="finn-card flex min-w-0 flex-col gap-4 p-4 sm:p-5">
                    <div class="flex items-center gap-3">
                      <LenderBadge lender={debt().lender} />
                      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div class="flex flex-wrap items-center gap-2">
                          <h3 class="truncate text-sm font-semibold">
                            {debt().label ?? debt().name}
                          </h3>
                          <Show when={debt().overdue > 0}>
                            <StatusPill tone="danger">{debt().overdue} overdue</StatusPill>
                          </Show>
                          <Show when={debt().remaining === 0}>
                            <StatusPill tone="positive">Paid off</StatusPill>
                          </Show>
                        </div>
                        <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
                          {debt().label === null ? '' : `${debt().name} · `}
                          <span class="money">
                            {privacy.money(debt().remaining, debt().currency)}
                          </span>{' '}
                          left of{' '}
                          <span class="money">{privacy.money(debt().total, debt().currency)}</span>
                        </span>
                        <Show when={nextPart(debt())}>
                          {(next) => (
                            <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
                              Due {shortDate(next().dueDate)}
                              <Show when={next().minimum !== null}>
                                , minimum{' '}
                                <span class="money">
                                  {privacy.money(next().minimum ?? 0, debt().currency)}
                                </span>
                              </Show>
                            </span>
                          )}
                        </Show>
                      </div>
                      <Menu>
                        <MenuTrigger
                          aria-label={`Actions for ${debtTitle(debt())}`}
                          disabled={props.vm.pending()}
                          class="-me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                        >
                          <MoreHorizontalIcon class="size-4" />
                        </MenuTrigger>
                        <MenuContent align="end">
                          <MenuItem onSelect={() => props.vm.openEdit(debt())}>
                            <MenuItemIcon>
                              <PencilIcon />
                            </MenuItemIcon>
                            Edit
                          </MenuItem>
                          <MenuItem
                            class="text-(--finn-danger)"
                            onSelect={() => props.vm.openDelete(debt())}
                          >
                            <MenuItemIcon>
                              <TrashIcon />
                            </MenuItemIcon>
                            Delete
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    </div>

                    <Progress
                      value={debt().total - debt().remaining}
                      min={0}
                      max={debt().total || 1}
                    >
                      <ProgressLabel class="sr-only">
                        Amount paid on {debtTitle(debt())}
                      </ProgressLabel>
                      <ProgressTrack>
                        <ProgressIndicator />
                      </ProgressTrack>
                    </Progress>

                    <Collapsible>
                      <CollapsibleTrigger class="group flex w-full items-center justify-between gap-2 text-sm font-medium text-(--ui-muted-foreground) hover:text-(--ui-foreground)">
                        Installments ({paidCount(debt())} of {debt().installments.length} paid)
                        <ChevronDownIcon class="size-4 shrink-0 transition-transform duration-150 ease-(--ease-out) group-data-open:rotate-180 motion-reduce:transition-none" />
                      </CollapsibleTrigger>
                      <CollapsiblePanel>
                        <ul class="flex flex-col divide-y divide-(--ui-border) text-xs text-(--ui-foreground) sm:text-sm">
                          <For each={debt().installments} keyed={(installment) => installment.id}>
                            {(installment) => (
                              <li class="flex min-h-12 items-center gap-2 py-2 sm:gap-3">
                                <span class="w-6 shrink-0 text-xs font-medium text-(--ui-muted-foreground) tabular-nums sm:w-7">
                                  #{installment().number}
                                </span>
                                <span class="min-w-0 flex-1 truncate">
                                  {shortDate(installment().dueDate)}
                                </span>
                                <span class="money shrink-0">
                                  {privacy.money(installment().amount, debt().currency)}
                                </span>
                                <Show
                                  when={installment().paidBy === null}
                                  fallback={
                                    <StatusPill tone="positive" class="w-16 justify-center">
                                      Paid
                                    </StatusPill>
                                  }
                                >
                                  <Button
                                    aria-label={`Pay ${debtTitle(debt())} installment ${installment().number}`}
                                    class="h-8 w-16 shrink-0 rounded-full px-0 text-xs"
                                    disabled={props.vm.pending()}
                                    onClick={() => props.vm.openPay(debt(), installment())}
                                  >
                                    Pay
                                  </Button>
                                </Show>
                              </li>
                            )}
                          </For>
                        </ul>
                      </CollapsiblePanel>
                    </Collapsible>
                  </article>
                )}
              </For>
            </div>
          </section>

          <Show when={view().groups.length > 0}>
            <section
              class="finn-split-main flex min-w-0 flex-col gap-3"
              aria-labelledby="installment-groups-heading"
            >
              <h2 id="installment-groups-heading" class="text-base font-semibold">
                {view().groupedBy === 'payday'
                  ? 'Installments by Payday'
                  : 'Installments by Period'}
              </h2>
              <div class="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-1">
                <For each={view().groups}>
                  {(group) => (
                    <div class="finn-card flex min-w-0 flex-col gap-2.5 p-4 sm:p-5">
                      <div class="flex items-baseline justify-between gap-2">
                        <h3 class="text-sm font-semibold">{group.label}</h3>
                        <div class="flex flex-col items-end">
                          <span class="money text-sm">{privacy.mask(totalText(group.items))}</span>
                          <Show when={group.items.some((item) => item.minimum < item.amount)}>
                            <span class="text-xs text-(--ui-muted-foreground)">
                              at least{' '}
                              <span class="money">
                                {privacy.mask(
                                  totalText(
                                    group.items.map((item) => ({
                                      amount: item.minimum,
                                      currency: item.currency,
                                    })),
                                  ),
                                )}
                              </span>
                            </span>
                          </Show>
                        </div>
                      </div>
                      <ul class="flex flex-col gap-2 text-sm">
                        <For each={group.items}>
                          {(item) => (
                            <li class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                              <span class="flex min-w-0 flex-wrap items-center gap-x-2">
                                <span class="truncate">{item.debtName}</span>
                                <span class="text-xs text-(--ui-muted-foreground)">
                                  {shortDate(item.dueDate)}
                                </span>
                                <Show when={item.overdue}>
                                  <StatusPill tone="danger">Overdue</StatusPill>
                                </Show>
                              </span>
                              <span class="flex shrink-0 items-center gap-3">
                                <span class="flex flex-col items-end">
                                  <span class="money">
                                    {privacy.money(item.amount, item.currency)}
                                  </span>
                                  <Show when={item.minimum < item.amount}>
                                    <span class="text-xs text-(--ui-muted-foreground)">
                                      min{' '}
                                      <span class="money">
                                        {privacy.money(item.minimum, item.currency)}
                                      </span>
                                    </span>
                                  </Show>
                                </span>
                                <Button
                                  aria-label={`Pay ${item.debtName}, due ${shortDate(item.dueDate)}`}
                                  class="h-8 w-16 shrink-0 rounded-full px-0 text-xs"
                                  disabled={props.vm.pending()}
                                  onClick={() => {
                                    const debt = view().debts.find((d) => d.id === item.debtId);
                                    const installment = debt?.installments.find(
                                      (i) => i.id === item.id,
                                    );
                                    if (debt && installment) {
                                      props.vm.openPay(debt, installment);
                                    }
                                  }}
                                >
                                  Pay
                                </Button>
                              </span>
                            </li>
                          )}
                        </For>
                      </ul>
                    </div>
                  )}
                </For>
              </div>
            </section>
          </Show>
        </div>
      </Show>

      <DebtSheet vm={props.vm} />

      <ActionSheet
        open={props.vm.paying() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closePay();
          }
        }}
      >
        <Show when={props.vm.paying()} keyed>
          {(current) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void props.vm.pay(event.currentTarget);
              }}
            >
              <ActionSheetTitle>
                Pay {debtTitle(current.debt)}
                {current.debt.tenor > 1 ? ` installment ${current.installment.number}` : ''}
              </ActionSheetTitle>
              <ActionSheetDescription>
                <span class="money">
                  {privacy.money(current.installment.amount, current.debt.currency)}
                </span>{' '}
                due {shortDate(current.installment.dueDate)}. Finn records the payment as an Expense
                in Debt Payment. Deleting that Expense undoes it.
              </ActionSheetDescription>
              <Show when={takesPartPayments(current.debt)}>
                <div class="finn-inset flex flex-col gap-3 p-4">
                  <SegmentedControl
                    aria-label="How much to pay"
                    value={props.vm.payPart()}
                    onValueChange={(next) => next && props.vm.setPayPart(next)}
                  >
                    <SegmentedControlIndicator />
                    <SegmentedControlItem value="full">Full</SegmentedControlItem>
                    <Show when={props.vm.payMinimum() !== null}>
                      <SegmentedControlItem value="minimum">Minimum</SegmentedControlItem>
                    </Show>
                    <SegmentedControlItem value="other">Other amount</SegmentedControlItem>
                  </SegmentedControl>
                  <Show when={props.vm.payPart() === 'minimum'}>
                    <p class="money m-0 text-lg">
                      {privacy.money(props.vm.payMinimum() ?? 0, current.debt.currency)}
                    </p>
                  </Show>
                  <Show when={props.vm.payPart() === 'other'}>
                    <Field>
                      <FieldLabel>Amount to pay</FieldLabel>
                      <MoneyInput
                        name="amount"
                        required
                        min={0}
                        currency={current.debt.currency}
                        onMinorUnitsChange={props.vm.setOtherAmount}
                      />
                      <FieldError match="valueMissing">Enter an amount.</FieldError>
                    </Field>
                  </Show>
                  <p class="m-0 text-xs text-(--ui-muted-foreground)" aria-live="polite">
                    {props.vm.paySummary() === null
                      ? 'You can pay less than the full amount.'
                      : privacy.mask(props.vm.paySummary() ?? '')}
                  </p>
                </div>
              </Show>
              <Field>
                <FieldLabel>Pay from</FieldLabel>
                <AccountPicker
                  name="accountId"
                  required
                  accounts={props.vm.usableAccounts()}
                  defaultValue={defaultAccountForKind(props.vm.usableAccounts(), 'expense')}
                />
                <FieldError match="valueMissing">Choose an Account.</FieldError>
              </Field>
              <DateField name="date" label="Paid on" required defaultValue={props.page().today} />
              <FormMessage error={props.vm.error()} />
              <div class="flex justify-end gap-2 pt-1">
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={props.vm.pending()}
                >
                  Pay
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
            <AlertDialogTitle>
              Delete <Show when={props.vm.deleting()}>{(debt) => debtTitle(debt())}</Show>?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Its Installments are deleted too. Payments and the disbursement stay as Transactions.
            </AlertDialogDescription>
            <FormMessage error={props.vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={props.vm.pending()}
                onClick={() => void props.vm.confirmDelete()}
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
