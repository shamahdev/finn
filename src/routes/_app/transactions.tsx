import { createFileRoute } from '@tanstack/solid-router';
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
import { For, Show } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import { AccountBadge } from '../../presentation/components/account-badge';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { MoneyInput } from '../../presentation/components/money-input';
import { getTransactionsPage } from '../../presentation/transactions/transactions.functions';
import { createTransactionsViewModel } from '../../presentation/transactions/transactions.view-model';
import type { TransactionView } from '../../presentation/transactions/transactions.view-model';

export const Route = createFileRoute('/_app/transactions')({
  validateSearch: (search: { period?: unknown }) => ({
    period:
      typeof search.period === 'string' && /^\d{4}-\d{2}$/.test(search.period)
        ? search.period
        : undefined,
  }),
  loaderDeps: ({ search }) => ({ period: search.period }),
  loader: ({ deps }) => getTransactionsPage({ data: { period: deps.period } }),
  head: () => ({ meta: [{ title: 'Transactions · Finn' }] }),
  component: Transactions,
});

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function Transactions() {
  const page = Route.useLoaderData();
  const vm = createTransactionsViewModel(page);

  const describe = (transaction: TransactionView) => {
    switch (transaction.kind) {
      case 'transfer':
        return `Transfer to ${vm.accountNamed(transaction.toAccountId)?.name ?? 'a deleted Account'}`;
      case 'adjustment':
        return 'Balance adjustment';
      case 'expense':
      case 'income':
        return vm.categoryNamed(transaction.categoryId)?.name ?? 'Deleted Category';
    }
  };

  const signedAmount = (transaction: TransactionView) => {
    const currency = vm.currencyOf(transaction.accountId);
    const sign = transaction.kind === 'expense' || transaction.kind === 'transfer' ? -1 : 1;
    return formatMoney(sign * transaction.amount, currency);
  };

  return (
    <div class="flex flex-col gap-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <Button aria-label="Previous Period" onClick={() => vm.goToPeriod(-1)}>
            <ChevronLeftIcon />
          </Button>
          <div class="flex flex-col">
            <h1 class="text-2xl font-semibold">{vm.label()}</h1>
            <p class="text-sm text-(--ui-muted-foreground)">
              {shortDate(vm.period().start)} to {shortDate(vm.period().end)}
            </p>
          </div>
          <Button aria-label="Next Period" onClick={() => vm.goToPeriod(1)}>
            <ChevronRightIcon />
          </Button>
        </div>
        <Button
          data-variant="solid"
          disabled={page().accounts.every((a) => a.archived)}
          onClick={() => vm.openNew()}
        >
          <PlusIcon />
          Record transaction
        </Button>
      </div>
      <Show when={page().accounts.length === 0}>
        <p>Add an Account first, then record its Transactions here.</p>
      </Show>
      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <div class="grid gap-6 sm:grid-cols-2">
        <For
          each={
            [
              { kind: 'income', title: 'Income' },
              { kind: 'expense', title: 'Spending' },
            ] as const
          }
        >
          {(section) => (
            <section class="flex flex-col gap-2" aria-labelledby={`${section.kind}-totals`}>
              <h2 id={`${section.kind}-totals`} class="text-lg font-semibold">
                {section.title}
              </h2>
              <Show
                when={vm.totals(section.kind).length > 0}
                fallback={<p class="text-sm text-(--ui-muted-foreground)">Nothing this Period.</p>}
              >
                <ul class="flex flex-col gap-1">
                  <For each={vm.totals(section.kind)}>
                    {(total) => (
                      <li class="flex justify-between gap-4 text-sm">
                        <span>{total.name}</span>
                        <span class="tabular-nums">{formatMoney(total.total, total.currency)}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </section>
          )}
        </For>
      </div>

      <section class="flex flex-col gap-2" aria-labelledby="transactions-heading">
        <h2 id="transactions-heading" class="text-lg font-semibold">
          Transactions
        </h2>
        <Show
          when={page().view.transactions.length > 0}
          fallback={
            <p class="text-sm text-(--ui-muted-foreground)">No Transactions this Period.</p>
          }
        >
          <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
            <For each={page().view.transactions}>
              {(transaction) => (
                <li class="flex flex-wrap items-center gap-3 px-3 py-2">
                  <span class="w-14 text-sm text-(--ui-muted-foreground)">
                    {shortDate(transaction.date)}
                  </span>
                  <span class="flex flex-1 flex-col">
                    <span>{describe(transaction)}</span>
                    <span class="text-xs text-(--ui-muted-foreground)">
                      {vm.accountNamed(transaction.accountId)?.name}
                      {transaction.note ? ` · ${transaction.note}` : ''}
                    </span>
                  </span>
                  <span class="flex flex-col items-end tabular-nums">
                    <span>{signedAmount(transaction)}</span>
                    <Show when={transaction.kind === 'transfer' ? transaction : undefined}>
                      {(transfer) => (
                        <span class="text-xs text-(--ui-muted-foreground)">
                          +{formatMoney(transfer().toAmount, vm.currencyOf(transfer().toAccountId))}
                        </span>
                      )}
                    </Show>
                  </span>
                  <Show
                    when={!(transaction.kind === 'expense' && transaction.transferId !== null)}
                    fallback={
                      <span class="text-xs text-(--ui-muted-foreground)">Transfer fee</span>
                    }
                  >
                    <Button disabled={vm.pending()} onClick={() => vm.openEdit(transaction)}>
                      <PencilIcon />
                      Edit
                    </Button>
                    <Button disabled={vm.pending()} onClick={() => vm.openDelete(transaction)}>
                      <TrashIcon />
                      Delete
                    </Button>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>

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
            <DialogTitle>
              {vm.editedTransaction() ? 'Edit transaction' : 'Record transaction'}
            </DialogTitle>

            <Show
              when={vm.editedTransaction()?.kind !== 'adjustment'}
              fallback={
                <Field>
                  <FieldLabelWithHelp
                    label="Change to the Balance"
                    help="Use a negative amount to lower the Balance."
                  />
                  <MoneyInput
                    name="amount"
                    required
                    currency={vm.currencyOf(vm.accountId())}
                    defaultMinorUnits={vm.editedTransaction()?.amount}
                  />
                </Field>
              }
            >
              <SegmentedControl
                aria-label="Transaction kind"
                value={vm.kind()}
                disabled={vm.editedTransaction() !== null}
                onValueChange={(next) => next && vm.setKind(next)}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="expense">Expense</SegmentedControlItem>
                <SegmentedControlItem value="income">Income</SegmentedControlItem>
                <SegmentedControlItem value="transfer">Transfer</SegmentedControlItem>
              </SegmentedControl>

              <Field>
                <FieldLabel>{vm.kind() === 'transfer' ? 'From' : 'Account'}</FieldLabel>
                <Select
                  required
                  value={vm.accountId()}
                  onValueChange={(next) => vm.setAccountId(next)}
                >
                  <SelectTrigger>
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

              <Show
                when={vm.kind() === 'transfer'}
                fallback={
                  <Field>
                    <FieldLabel>Category</FieldLabel>
                    <Show when={vm.kind()} keyed>
                      {(currentKind) => (
                        <Select
                          name="categoryId"
                          required
                          placeholder={`Choose an ${currentKind} Category`}
                          defaultValue={(() => {
                            const edited = vm.editedTransaction();
                            return edited && 'categoryId' in edited ? edited.categoryId : undefined;
                          })()}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <For each={vm.categoryChoices()}>
                              {(category) => (
                                <SelectItem value={category.id}>{category.name}</SelectItem>
                              )}
                            </For>
                          </SelectContent>
                        </Select>
                      )}
                    </Show>
                  </Field>
                }
              >
                <Field>
                  <FieldLabel>To</FieldLabel>
                  <Select
                    required
                    value={vm.toAccountId()}
                    onValueChange={(next) => vm.setToAccountId(next)}
                  >
                    <SelectTrigger>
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
              </Show>

              <Field>
                <FieldLabel>{vm.kind() === 'transfer' ? 'Amount sent' : 'Amount'}</FieldLabel>
                <Show when={vm.currencyOf(vm.accountId())} keyed>
                  {(currency) => (
                    <MoneyInput
                      name="amount"
                      required
                      min={0}
                      currency={currency}
                      defaultMinorUnits={vm.editedTransaction()?.amount}
                      onMinorUnitsChange={vm.setAmount}
                    />
                  )}
                </Show>
              </Field>

              <Show when={vm.crossCurrency()}>
                <Field>
                  <FieldLabelWithHelp
                    label="Amount received"
                    help="Prefilled from the latest Exchange rate. Change it to match what the bank paid."
                  />
                  <Show when={vm.receivedDefault()} keyed>
                    {(received) => (
                      <MoneyInput
                        name="toAmount"
                        required
                        min={0}
                        currency={received.currency}
                        defaultMinorUnits={received.amount}
                      />
                    )}
                  </Show>
                </Field>
              </Show>

              <Show when={vm.kind() === 'transfer'}>
                <Field>
                  <FieldLabelWithHelp
                    label="Fee"
                    help="Recorded as an Expense in Admin Fees on the sending Account."
                  />
                  <Show when={vm.currencyOf(vm.accountId())} keyed>
                    {(currency) => (
                      <MoneyInput
                        name="fee"
                        min={0}
                        currency={currency}
                        defaultMinorUnits={(() => {
                          const edited = vm.editedTransaction();
                          return edited ? vm.feeOf(edited) : 0;
                        })()}
                      />
                    )}
                  </Show>
                </Field>
              </Show>
            </Show>

            <Field name="date">
              <FieldLabel>Date</FieldLabel>
              <Input
                type="date"
                required
                defaultValue={vm.editedTransaction()?.date ?? page().today}
              />
              <FieldError match="valueMissing">Choose a date.</FieldError>
            </Field>
            <Field name="note">
              <FieldLabel>Note</FieldLabel>
              <Input maxlength={200} defaultValue={vm.editedTransaction()?.note ?? ''} />
            </Field>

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

      <Dialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeDelete();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <div class="flex flex-col gap-4">
            <DialogTitle>Delete this Transaction?</DialogTitle>
            <DialogDescription>
              {vm.deleting()?.kind === 'transfer'
                ? 'Both Balances change back, and its fee is deleted too.'
                : 'The Account Balance changes back.'}
            </DialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button
                data-variant="solid"
                disabled={vm.pending()}
                onClick={() => vm.confirmDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
