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
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { For, Show, createMemo } from 'solid-js';
import type { Accessor } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { AccountBadge, LenderBadge } from '../components/account-badge';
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
  PlusIcon,
  TrashIcon,
} from '../components/icons';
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
    props.vm.adding() || props.vm.paying() !== null || props.vm.deleting() !== null;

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
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Remaining debt</span>
            <span class="truncate text-lg font-semibold tabular-nums">
              {privacy.mask(summary().remainingText)}
            </span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Active debts</span>
            <span class="text-lg font-semibold tabular-nums">{summary().activeCount}</span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              Overdue installments
            </span>
            <span
              class={`text-lg font-semibold tabular-nums ${
                summary().overdueCount > 0 ? 'text-(--finn-danger)' : ''
              }`}
            >
              {summary().overdueCount}
            </span>
          </div>
        </div>

        <section class="flex flex-col gap-3" aria-labelledby="debts-heading">
          <h2 id="debts-heading" class="text-base font-semibold">
            All debts
          </h2>
          <For each={view().debts} keyed={(debt) => debt.id}>
            {(debt) => (
              <article class="flex flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
                <div class="flex items-center gap-3">
                  <LenderBadge lender={debt().lender} />
                  <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="truncate text-sm font-semibold">{debt().name}</h3>
                      <Show when={debt().overdue > 0}>
                        <StatusPill tone="danger">{debt().overdue} overdue</StatusPill>
                      </Show>
                      <Show when={debt().remaining === 0}>
                        <StatusPill tone="positive">Paid off</StatusPill>
                      </Show>
                    </div>
                    <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
                      {privacy.money(debt().remaining, debt().currency)} left of{' '}
                      {privacy.money(debt().total, debt().currency)}
                    </span>
                  </div>
                  <Menu>
                    <MenuTrigger
                      aria-label={`Actions for ${debt().name}`}
                      disabled={props.vm.pending()}
                      class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                    >
                      <MoreHorizontalIcon class="size-4" />
                    </MenuTrigger>
                    <MenuContent align="end">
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

                <Progress value={paidCount(debt())} min={0} max={debt().installments.length || 1}>
                  <ProgressLabel class="sr-only">Installments paid on {debt().name}</ProgressLabel>
                  <ProgressTrack>
                    <ProgressIndicator />
                  </ProgressTrack>
                </Progress>

                <Collapsible defaultOpen={debt().installments.length <= 6}>
                  <CollapsibleTrigger class="group flex w-full items-center justify-between gap-2 text-sm font-medium text-(--ui-muted-foreground) hover:text-(--ui-foreground)">
                    Installments ({paidCount(debt())} of {debt().installments.length} paid)
                    <ChevronDownIcon class="size-4 shrink-0 transition-transform group-data-open:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsiblePanel>
                    <ul class="flex flex-col divide-y divide-(--ui-border) text-sm text-(--ui-foreground)">
                      <For each={debt().installments} keyed={(installment) => installment.id}>
                        {(installment) => (
                          <li class="flex min-h-12 items-center gap-3 py-2">
                            <span class="w-7 shrink-0 text-xs font-medium text-(--ui-muted-foreground) tabular-nums">
                              #{installment().number}
                            </span>
                            <span class="min-w-0 flex-1">{shortDate(installment().dueDate)}</span>
                            <span class="shrink-0 font-semibold tabular-nums">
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
                                aria-label={`Pay ${debt().name} installment ${installment().number}`}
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
        </section>

        <Show when={view().groups.length > 0}>
          <section class="flex flex-col gap-3" aria-labelledby="installment-groups-heading">
            <h2 id="installment-groups-heading" class="text-base font-semibold">
              {view().groupedBy === 'payday' ? 'Installments by Payday' : 'Installments by Period'}
            </h2>
            <div class="grid items-start gap-3 md:grid-cols-2">
              <For each={view().groups}>
                {(group) => (
                  <div class="flex flex-col gap-2 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
                    <div class="flex items-baseline justify-between gap-2">
                      <h3 class="text-sm font-semibold">{group.label}</h3>
                      <span class="text-sm font-semibold tabular-nums">
                        {privacy.mask(totalText(group.items))}
                      </span>
                    </div>
                    <ul class="flex flex-col gap-1.5 text-sm">
                      <For each={group.items}>
                        {(item) => (
                          <li class="flex items-center justify-between gap-3">
                            <span class="flex min-w-0 flex-wrap items-center gap-x-2">
                              <span class="truncate">{item.debtName}</span>
                              <span class="text-xs text-(--ui-muted-foreground)">
                                {shortDate(item.dueDate)}
                              </span>
                              <Show when={item.overdue}>
                                <StatusPill tone="danger">Overdue</StatusPill>
                              </Show>
                            </span>
                            <span class="shrink-0 tabular-nums">
                              {privacy.money(item.amount, item.currency)}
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
      </Show>

      <DebtSheet vm={props.vm} today={props.page().today} />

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
                Pay {current.debt.name} installment {current.installment.number}
              </ActionSheetTitle>
              <ActionSheetDescription>
                Records {privacy.money(current.installment.amount, current.debt.currency)} as an
                Expense in Debt Payment. Deleting that Expense marks the Installment unpaid.
              </ActionSheetDescription>
              <Field>
                <FieldLabel>Pay from</FieldLabel>
                <Select
                  name="accountId"
                  required
                  placeholder="Choose an Account"
                  defaultValue={
                    defaultAccountForKind(props.vm.usableAccounts(), 'expense') ?? undefined
                  }
                >
                  <SelectTrigger class="w-full">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={props.vm.usableAccounts()}>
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
            <AlertDialogTitle>Delete {props.vm.deleting()?.name}?</AlertDialogTitle>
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
