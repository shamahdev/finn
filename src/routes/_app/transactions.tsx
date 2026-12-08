import { Link, createFileRoute } from '@tanstack/solid-router';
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
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo } from 'solid-js';

import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney } from '../../domain/money/amounts';
import { buildSpendingHeatmap } from '../../domain/transaction/spending-heatmap';
import { AccountBadge } from '../../presentation/components/account-badge';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { CategorySelect } from '../../presentation/components/category-select';
import { DateField } from '../../presentation/components/date-field';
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
import { SpendingHeatmap } from '../../presentation/components/spending-heatmap';
import { getTransactionsPage } from '../../presentation/transactions/transactions.functions';
import { createTransactionsViewModel } from '../../presentation/transactions/transactions.view-model';
import type {
  RecordKind,
  TransactionView,
} from '../../presentation/transactions/transactions.view-model';

type TransactionsSearch = {
  period?: string;
  new?: RecordKind;
};

function parseNewKind(value: unknown): RecordKind | undefined {
  return value === 'expense' || value === 'income' || value === 'transfer' ? value : undefined;
}

export const Route = createFileRoute('/_app/transactions')({
  validateSearch: (search: { period?: unknown; new?: unknown }): TransactionsSearch => {
    const result: TransactionsSearch = {};
    if (typeof search.period === 'string' && /^\d{4}-\d{2}$/.test(search.period)) {
      result.period = search.period;
    }
    const kind = parseNewKind(search.new);
    if (kind) {
      result.new = kind;
    }
    return result;
  },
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
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createTransactionsViewModel(page);

  createEffect(
    () => search().new,
    (requested) => {
      if (!requested) {
        return;
      }
      if (page().accounts.some((a) => !a.archived)) {
        vm.openNew(requested);
      }
      void navigate({ search: (prev) => ({ period: prev.period }), replace: true });
    },
  );

  const categoriesById = () => categoryMap(page().categories);
  const heatmap = createMemo(() =>
    buildSpendingHeatmap({
      period: vm.period(),
      transactions: page().view.transactions,
      currencyOf: vm.currencyOf,
      defaultCurrency: page().view.defaultCurrency,
      latestRate: page().rate,
    }),
  );

  const describe = (transaction: TransactionView) => {
    switch (transaction.kind) {
      case 'transfer':
        return `Transfer to ${vm.accountNamed(transaction.toAccountId)?.name ?? 'a deleted Account'}`;
      case 'adjustment':
        return 'Balance adjustment';
      case 'expense':
      case 'income': {
        const category = categoriesById().get(transaction.categoryId);
        return category ? categoryDisplayName(category, categoriesById()) : 'Deleted Category';
      }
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
        <div class="flex items-center gap-3">
          <Toolbar aria-label="Period navigation">
            <ToolbarButton aria-label="Previous Period" onClick={() => void vm.goToPeriod(-1)}>
              <ChevronLeftIcon />
            </ToolbarButton>
            <ToolbarButton aria-label="Next Period" onClick={() => void vm.goToPeriod(1)}>
              <ChevronRightIcon />
            </ToolbarButton>
          </Toolbar>
          <div class="flex flex-col">
            <h1 class="text-xl font-semibold sm:text-2xl">{vm.label()}</h1>
            <p class="text-sm text-(--ui-muted-foreground)">
              {shortDate(vm.period().start)} to {shortDate(vm.period().end)}
            </p>
          </div>
        </div>
        <Button
          data-variant="solid"
          disabled={page().accounts.every((a) => a.archived)}
          onClick={() => vm.openNew()}
          class="w-full sm:w-auto"
        >
          <PlusIcon />
          Record transaction
        </Button>
      </div>
      <Show when={page().accounts.length === 0}>
        <p class="text-sm text-(--ui-muted-foreground)">
          Add an Account first, then record its Transactions here.{' '}
          <Link to="/accounts" search={{ new: '1' }} class="text-(--ui-foreground) underline">
            Add account
          </Link>
        </p>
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
              <CategoryBreakdown
                compact
                items={vm.totals(section.kind)}
                categories={page().categories}
                emptyText="Nothing this Period."
              />
            </section>
          )}
        </For>
      </div>

      <SpendingHeatmap heatmap={heatmap()} />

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
          <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={page().view.transactions}>
              {(transaction) => (
                <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <span class="w-14 shrink-0 text-sm text-(--ui-muted-foreground)">
                    {shortDate(transaction.date)}
                  </span>
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate">{describe(transaction)}</span>
                    <span class="truncate text-xs text-(--ui-muted-foreground)">
                      {vm.accountNamed(transaction.accountId)?.name}
                      {transaction.note ? ` · ${transaction.note}` : ''}
                    </span>
                  </span>
                  <span class="flex shrink-0 flex-col items-end tabular-nums">
                    <span>{signedAmount(transaction)}</span>
                    <Show when={transaction.kind === 'transfer' ? transaction : undefined}>
                      {(transfer) => (
                        <span class="text-xs text-(--ui-muted-foreground)">
                          +{formatMoney(transfer().toAmount, vm.currencyOf(transfer().toAccountId))}
                        </span>
                      )}
                    </Show>
                  </span>
                  <div class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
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
                  </div>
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

              <Show
                when={vm.kind() === 'transfer'}
                fallback={
                  <Field>
                    <FieldLabel>Category</FieldLabel>
                    <Show when={vm.kind()} keyed>
                      {(kind) => (
                        <CategorySelect
                          categories={page().categories}
                          kind={kind === 'income' ? 'income' : 'expense'}
                          name="categoryId"
                          required
                          placeholder="Choose one"
                          defaultValue={(() => {
                            const edited = vm.editedTransaction();
                            return edited && 'categoryId' in edited ? edited.categoryId : undefined;
                          })()}
                        />
                      )}
                    </Show>
                    <FieldError match="valueMissing">Choose a Category.</FieldError>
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
                <FieldError match="valueMissing">Enter an amount.</FieldError>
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
                  <FieldError match="valueMissing">Enter the amount received.</FieldError>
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

            <DateField
              name="date"
              label="Date"
              required
              defaultValue={vm.editedTransaction()?.date ?? page().today}
            />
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
            <AlertDialogTitle>Delete this Transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              {vm.deleting()?.kind === 'transfer'
                ? 'Both Balances change back, and its fee is deleted too.'
                : 'The Account Balance changes back.'}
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
