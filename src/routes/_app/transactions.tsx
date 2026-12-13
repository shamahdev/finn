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
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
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
import { Tabs, TabsList, TabsPanel, TabsTab, TabsTabIcon } from '@ui-sdk/solid/tabs';
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { addDays } from '../../domain/schedule/recurrence';
import { buildSpendingHeatmap } from '../../domain/transaction/spending-heatmap';
import { AccountBadge } from '../../presentation/components/account-badge';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { CategorySelect } from '../../presentation/components/category-select';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from '../../presentation/components/icons';
import { MoneyInput } from '../../presentation/components/money-input';
import { SpendingHeatmap } from '../../presentation/components/spending-heatmap';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';
import { getTransactionsPage } from '../../presentation/transactions/transactions.functions';
import { createTransactionsViewModel } from '../../presentation/transactions/transactions.view-model';
import type {
  RecordKind,
  TransactionView,
} from '../../presentation/transactions/transactions.view-model';

type KindFilter = 'all' | 'expense' | 'income' | 'transfer' | 'adjustment';
type UrlKindFilter = Exclude<KindFilter, 'all'>;

type TransactionsSearch = {
  period?: string;
  new?: RecordKind;
  account?: string;
  kind?: UrlKindFilter;
};

const allAccountsSentinel = '__all__';

function parseNewKind(value: unknown): RecordKind | undefined {
  return value === 'expense' || value === 'income' || value === 'transfer' ? value : undefined;
}

function parseKindFilter(value: unknown): UrlKindFilter | undefined {
  return value === 'expense' || value === 'income' || value === 'transfer' || value === 'adjustment'
    ? value
    : undefined;
}

export const Route = createFileRoute('/_app/transactions')({
  validateSearch: (search: {
    period?: unknown;
    new?: unknown;
    account?: unknown;
    kind?: unknown;
  }): TransactionsSearch => {
    const result: TransactionsSearch = {};
    if (typeof search.period === 'string' && /^\d{4}-\d{2}$/.test(search.period)) {
      result.period = search.period;
    }
    const newKind = parseNewKind(search.new);
    if (newKind) {
      result.new = newKind;
    }
    if (typeof search.account === 'string' && search.account.length > 0) {
      result.account = search.account;
    }
    const kind = parseKindFilter(search.kind);
    if (kind) {
      result.kind = kind;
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

const groupDateLabel = (date: string, today: string) => {
  if (date === today) {
    return 'Today';
  }
  if (date === addDays(today, -1)) {
    return 'Yesterday';
  }
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const sumTotals = (items: ReadonlyArray<{ currency: Currency; total: number }>) => {
  const map = new Map<Currency, number>();
  for (const item of items) {
    map.set(item.currency, (map.get(item.currency) ?? 0) + item.total);
  }
  return [...map.entries()];
};

const formatSummary = (entries: ReadonlyArray<[Currency, number]>, fallbackCurrency: Currency) =>
  entries.length === 0
    ? formatMoney(0, fallbackCurrency)
    : entries.map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');

function Transactions() {
  const page = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createTransactionsViewModel(page);

  const [query, setQuery] = createSignal('');
  const [dayFilter, setDayFilter] = createSignal<string | null>(null);
  const kindFilter = (): KindFilter => search().kind ?? 'all';
  const setKindFilter = (next: KindFilter) => {
    void navigate({
      search: (prev) => ({
        period: prev.period,
        account: prev.account,
        kind: next === 'all' ? undefined : next,
      }),
      replace: true,
    });
  };

  createEffect(
    () => vm.period().key,
    () => {
      setDayFilter(null);
    },
  );

  createEffect(
    () => search().new,
    (requested) => {
      if (!requested) {
        return;
      }
      vm.openNew(requested, search().account);
      void navigate({
        search: (prev) => ({ period: prev.period, account: prev.account, kind: prev.kind }),
        replace: true,
      });
    },
  );

  const selectedAccountId = () => search().account ?? allAccountsSentinel;
  const setSelectedAccount = (next: string | null) => {
    const account = !next || next === allAccountsSentinel ? undefined : next;
    void navigate({
      search: (prev) => ({ period: prev.period, account, kind: prev.kind }),
      replace: true,
    });
  };

  const categoriesById = () => categoryMap(page().categories);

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
    const prefix =
      transaction.kind === 'income' || (transaction.kind === 'adjustment' && transaction.amount > 0)
        ? '+'
        : '';
    return `${prefix}${formatMoney(sign * transaction.amount, currency)}`;
  };

  const filteredTransactions = createMemo(() => {
    const q = query().trim().toLowerCase();
    const activeKind = kindFilter();
    const activeAccount = search().account;
    const activeDay = dayFilter();

    return page().view.transactions.filter((tx) => {
      if (activeKind !== 'all' && tx.kind !== activeKind) {
        return false;
      }
      if (activeAccount) {
        const matchesSource = tx.accountId === activeAccount;
        const matchesDest = tx.kind === 'transfer' && tx.toAccountId === activeAccount;
        if (!matchesSource && !matchesDest) {
          return false;
        }
      }
      if (activeDay && tx.date !== activeDay) {
        return false;
      }
      if (q) {
        const title = describe(tx).toLowerCase();
        const acct = (vm.accountNamed(tx.accountId)?.name ?? '').toLowerCase();
        const note = tx.note.toLowerCase();
        const amt = formatMoney(tx.amount, vm.currencyOf(tx.accountId)).toLowerCase();
        if (!title.includes(q) && !acct.includes(q) && !note.includes(q) && !amt.includes(q)) {
          return false;
        }
      }
      return true;
    });
  });

  const groupedByDate = createMemo(() => {
    const groups: Array<{ date: string; items: Array<TransactionView> }> = [];
    for (const tx of filteredTransactions()) {
      const last = groups.at(-1);
      if (last && last.date === tx.date) {
        last.items.push(tx);
      } else {
        groups.push({ date: tx.date, items: [tx] });
      }
    }
    return groups;
  });

  const hasFilters = () =>
    query().trim() !== '' ||
    kindFilter() !== 'all' ||
    Boolean(search().account) ||
    dayFilter() !== null;

  const clearFilters = () => {
    setQuery('');
    setDayFilter(null);
    if (search().account || search().kind) {
      void navigate({
        search: (prev) => ({ period: prev.period }),
        replace: true,
      });
    }
  };

  const sumFilteredKind = (kindOf: 'expense' | 'income') => {
    const map = new Map<Currency, number>();
    for (const tx of filteredTransactions()) {
      if (tx.kind === kindOf) {
        const currency = vm.currencyOf(tx.accountId);
        map.set(currency, (map.get(currency) ?? 0) + tx.amount);
      }
    }
    return [...map.entries()];
  };

  const incomeSummary = createMemo(() =>
    formatSummary(
      hasFilters() ? sumFilteredKind('income') : sumTotals(vm.totals('income')),
      page().view.defaultCurrency,
    ),
  );
  const expenseSummary = createMemo(() =>
    formatSummary(
      hasFilters() ? sumFilteredKind('expense') : sumTotals(vm.totals('expense')),
      page().view.defaultCurrency,
    ),
  );

  const heatmap = createMemo(() =>
    buildSpendingHeatmap({
      period: vm.period(),
      transactions: page().view.transactions,
      currencyOf: vm.currencyOf,
      defaultCurrency: page().view.defaultCurrency,
      latestRate: page().rate,
    }),
  );

  const hasAccounts = () => vm.accountChoices().length > 0;
  const canTransfer = () => vm.activeAccountCount() >= 2;
  const showTransferEmpty = () =>
    (vm.kind() === 'transfer' && !canTransfer() && !vm.editedTransaction()) ||
    (vm.kind() !== 'transfer' && !hasAccounts() && !vm.editedTransaction());

  const renderAccountSelect = (
    label: string,
    value: () => string | null,
    onChange: (next: string | null) => void,
    excludeId?: () => string | null,
  ) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select required value={value()} onValueChange={onChange}>
        <SelectTrigger class="w-full">
          <SelectValueIcon />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <For each={vm.accountChoices().filter((a) => !excludeId || a.id !== excludeId())}>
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
  );

  const renderAmountField = (label: string) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Show when={vm.currencyOf(vm.accountId())} keyed>
        {(currency) => (
          <MoneyInput
            name="amount"
            required
            min={0}
            currency={currency}
            defaultMinorUnits={vm.amount() ?? vm.editedTransaction()?.amount}
            onMinorUnitsChange={vm.setAmount}
          />
        )}
      </Show>
      <FieldError match="valueMissing">Enter an amount.</FieldError>
    </Field>
  );

  const renderCategoryField = (kind: 'expense' | 'income') => (
    <Field>
      <FieldLabel>Category</FieldLabel>
      <CategorySelect
        categories={page().categories}
        kind={kind}
        name="categoryId"
        required
        placeholder="Choose one"
        defaultValue={(() => {
          const edited = vm.editedTransaction();
          return edited && 'categoryId' in edited && edited.kind === kind
            ? edited.categoryId
            : undefined;
        })()}
      />
      <FieldError match="valueMissing">Choose a Category.</FieldError>
    </Field>
  );

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Transactions"
        subtitle={`${vm.label()} (${shortDate(vm.period().start)} to ${shortDate(vm.period().end)})`}
        actions={
          <>
            <Toolbar
              aria-label="Period navigation"
              class="flex h-9 items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0.5"
            >
              <ToolbarButton
                aria-label="Previous Period"
                class="size-8 rounded-full border-0 p-0"
                onClick={() => void vm.goToPeriod(-1, search().account)}
              >
                <ChevronLeftIcon class="size-4" />
              </ToolbarButton>
              <Show when={!vm.isCurrentPeriod()}>
                <ToolbarButton
                  class="h-8 rounded-full border-0 px-2.5 text-xs font-medium"
                  onClick={() => void vm.goToCurrentPeriod(search().account)}
                >
                  Current
                </ToolbarButton>
              </Show>
              <ToolbarButton
                aria-label="Next Period"
                class="size-8 rounded-full border-0 p-0"
                onClick={() => void vm.goToPeriod(1, search().account)}
              >
                <ChevronRightIcon class="size-4" />
              </ToolbarButton>
            </Toolbar>
            <Button
              data-variant="solid"
              onClick={() => vm.openNew('expense', search().account)}
              class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
            >
              <PlusIcon class="size-4" />
              Record transaction
            </Button>
          </>
        }
      />

      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <div class="grid gap-3 sm:grid-cols-3">
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">
            {hasFilters() ? 'Income (filtered)' : 'Income'}
          </span>
          <span class="truncate text-lg font-semibold text-(--finn-positive) tabular-nums">
            {incomeSummary()}
          </span>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">
            {hasFilters() ? 'Spending (filtered)' : 'Spending'}
          </span>
          <span class="truncate text-lg font-semibold tabular-nums">{expenseSummary()}</span>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3.5 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Transactions</span>
          <span class="text-lg font-semibold tabular-nums">
            {filteredTransactions().length}
            <Show when={hasFilters()}>
              <span class="ms-1.5 text-sm font-normal text-(--ui-muted-foreground)">
                of {page().view.transactions.length}
              </span>
            </Show>
          </span>
        </div>
      </div>

      <section aria-labelledby="transactions-heading" class="flex flex-col gap-4">
        <h2 id="transactions-heading" class="sr-only">
          Transactions list
        </h2>
        <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-3.5 shadow-2xs">
          <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div class="relative flex-1">
              <SearchIcon class="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-(--ui-muted-foreground)" />
              <Input
                aria-label="Search transactions"
                placeholder="Search category, account, amount, or note..."
                value={query()}
                onInput={(event) => setQuery(event.currentTarget.value)}
                class="h-9 w-full rounded-full ps-9 pe-8"
              />
              <Show when={query().length > 0}>
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  class="absolute top-1/2 end-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                >
                  <XIcon class="size-3.5" />
                </button>
              </Show>
            </div>
            <div class="w-full sm:w-52">
              <Select value={selectedAccountId()} onValueChange={setSelectedAccount}>
                <SelectTrigger aria-label="Filter by account" class="h-9 w-full rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allAccountsSentinel}>All accounts</SelectItem>
                  <For each={page().accounts}>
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
                        {account.name}
                      </SelectItem>
                    )}
                  </For>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="overflow-x-auto">
              <SegmentedControl
                aria-label="Filter by transaction kind"
                value={kindFilter()}
                onValueChange={(next) => next && setKindFilter(next)}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="all">All</SegmentedControlItem>
                <SegmentedControlItem value="expense">Expenses</SegmentedControlItem>
                <SegmentedControlItem value="income">Income</SegmentedControlItem>
                <SegmentedControlItem value="transfer">Transfers</SegmentedControlItem>
                <SegmentedControlItem value="adjustment">Adjustments</SegmentedControlItem>
              </SegmentedControl>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <Show when={dayFilter()}>
                {(picked) => (
                  <button
                    type="button"
                    onClick={() => setDayFilter(null)}
                    class="inline-flex items-center gap-1 rounded-full bg-(--ui-muted) px-2.5 py-1 text-xs font-medium text-(--ui-foreground)"
                  >
                    <span>Day: {shortDate(picked())}</span>
                    <XIcon class="size-3" />
                  </button>
                )}
              </Show>
              <Show when={hasFilters()}>
                <Button
                  data-variant="ghost"
                  class="h-8 rounded-full px-3 text-xs font-semibold"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              </Show>
            </div>
          </div>
        </div>

        <h2 id="transactions-heading" class="sr-only">
          Transactions list
        </h2>

        <Show
          when={groupedByDate().length > 0}
          fallback={
            <Show
              when={hasFilters()}
              fallback={
                <EmptyState
                  icon={<ArrowLeftRightIcon class="size-5" />}
                  title="No Transactions this Period"
                  description="Record an expense, income, or transfer to start tracking your cashflow."
                  action={
                    <Button
                      data-variant="solid"
                      class="h-9 rounded-full px-4"
                      onClick={() => vm.openNew('expense', search().account)}
                    >
                      <PlusIcon class="size-4" />
                      Record transaction
                    </Button>
                  }
                />
              }
            >
              <EmptyState
                icon={<SearchIcon class="size-5" />}
                title="No matching Transactions"
                description="Try clearing your search or changing the account and type filters."
                action={
                  <Button class="h-9 rounded-full px-4" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            </Show>
          }
        >
          <div class="flex flex-col gap-5">
            <For each={groupedByDate()}>
              {(group) => (
                <div class="flex flex-col gap-2">
                  <h3 class="px-1 text-xs font-semibold tracking-wide text-(--ui-muted-foreground) uppercase">
                    {groupDateLabel(group.date, page().today)}
                  </h3>
                  <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
                    <For each={group.items}>
                      {(transaction) => {
                        const account = () => vm.accountNamed(transaction.accountId);
                        const isFee = () =>
                          transaction.kind === 'expense' && transaction.transferId !== null;
                        const isPositive = () =>
                          transaction.kind === 'income' ||
                          (transaction.kind === 'adjustment' && transaction.amount > 0);
                        return (
                          <li class="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-(--ui-background)/70">
                            <div class="relative shrink-0">
                              <AccountBadge
                                preset={account()?.preset}
                                icon={account()?.icon ?? 'wallet'}
                                color={account()?.color ?? '#475569'}
                              />
                              <span
                                aria-hidden="true"
                                class={`absolute -end-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full border-2 border-(--ui-surface) ${
                                  transaction.kind === 'income'
                                    ? 'bg-(--finn-positive-bg) text-(--finn-positive)'
                                    : transaction.kind === 'transfer'
                                      ? 'bg-(--ui-muted) text-(--ui-foreground)'
                                      : 'bg-(--ui-foreground) text-white'
                                }`}
                              >
                                <Show
                                  when={transaction.kind === 'income'}
                                  fallback={
                                    <Show
                                      when={transaction.kind === 'transfer'}
                                      fallback={<ArrowUpRightIcon class="size-2.5" />}
                                    >
                                      <ArrowLeftRightIcon class="size-2.5" />
                                    </Show>
                                  }
                                >
                                  <ArrowDownLeftIcon class="size-2.5" />
                                </Show>
                              </span>
                            </div>

                            <div class="flex min-w-0 flex-1 flex-col">
                              <div class="flex items-center gap-2">
                                <span class="truncate text-sm font-semibold">
                                  {describe(transaction)}
                                </span>
                                <Show when={isFee()}>
                                  <StatusPill>Transfer fee</StatusPill>
                                </Show>
                              </div>
                              <span class="truncate text-xs text-(--ui-muted-foreground)">
                                {account()?.name ?? 'Deleted Account'}
                                {transaction.note ? ` · ${transaction.note}` : ''}
                              </span>
                            </div>

                            <div class="flex shrink-0 flex-col items-end tabular-nums">
                              <span
                                class={`text-sm font-semibold ${
                                  isPositive() ? 'text-(--finn-positive)' : 'text-(--ui-foreground)'
                                }`}
                              >
                                {signedAmount(transaction)}
                              </span>
                              <Show
                                when={transaction.kind === 'transfer' ? transaction : undefined}
                              >
                                {(transfer) => (
                                  <span class="text-xs text-(--ui-muted-foreground)">
                                    +
                                    {formatMoney(
                                      transfer().toAmount,
                                      vm.currencyOf(transfer().toAccountId),
                                    )}
                                  </span>
                                )}
                              </Show>
                            </div>

                            <Show
                              when={!isFee()}
                              fallback={<span aria-hidden="true" class="size-8 shrink-0" />}
                            >
                              <Menu>
                                <MenuTrigger
                                  aria-label={`Actions for ${describe(transaction)}`}
                                  disabled={vm.pending()}
                                  class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                                >
                                  <MoreHorizontalIcon class="size-4" />
                                </MenuTrigger>
                                <MenuContent align="end">
                                  <MenuItem onSelect={() => vm.openEdit(transaction)}>
                                    <MenuItemIcon>
                                      <PencilIcon />
                                    </MenuItemIcon>
                                    Edit
                                  </MenuItem>
                                  <MenuSeparator />
                                  <MenuItem
                                    class="text-(--finn-danger)"
                                    onSelect={() => vm.openDelete(transaction)}
                                  >
                                    <MenuItemIcon>
                                      <TrashIcon />
                                    </MenuItemIcon>
                                    Delete
                                  </MenuItem>
                                </MenuContent>
                              </Menu>
                            </Show>
                          </li>
                        );
                      }}
                    </For>
                  </ul>
                </div>
              )}
            </For>
          </div>
        </Show>
      </section>

      <section aria-labelledby="period-insights-heading" class="flex flex-col gap-4 pt-2">
        <h2 id="period-insights-heading" class="text-base font-semibold">
          Period insights
        </h2>
        <SpendingHeatmap
          heatmap={heatmap()}
          selectedDate={dayFilter()}
          onSelectDate={(date) => {
            setDayFilter(date);
            if (date) {
              document
                .getElementById('transactions-heading')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }}
        />
        <div class="rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs">
          <Tabs defaultValue="expense">
            <TabsList aria-label="Category totals">
              <TabsTab value="expense">Spending by category</TabsTab>
              <TabsTab value="income">Income by category</TabsTab>
            </TabsList>
            <TabsPanel value="expense" class="pt-4">
              <CategoryBreakdown
                items={vm.totals('expense')}
                categories={page().categories}
                emptyText="No spending this Period."
              />
            </TabsPanel>
            <TabsPanel value="income" class="pt-4">
              <CategoryBreakdown
                items={vm.totals('income')}
                categories={page().categories}
                emptyText="No income this Period."
              />
            </TabsPanel>
          </Tabs>
        </div>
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
              <Tabs
                value={vm.kind()}
                onValueChange={(next) => {
                  const parsed = parseNewKind(next);
                  if (parsed && !vm.editedTransaction()) {
                    vm.setKind(parsed);
                  }
                }}
              >
                <TabsList aria-label="Transaction kind" class="grid w-full grid-cols-3">
                  <TabsTab
                    value="expense"
                    disabled={vm.editedTransaction() !== null && vm.kind() !== 'expense'}
                    class="justify-center"
                  >
                    <TabsTabIcon>
                      <ArrowUpRightIcon class="size-3.5" />
                    </TabsTabIcon>
                    Expense
                  </TabsTab>
                  <TabsTab
                    value="income"
                    disabled={vm.editedTransaction() !== null && vm.kind() !== 'income'}
                    class="justify-center"
                  >
                    <TabsTabIcon>
                      <ArrowDownLeftIcon class="size-3.5" />
                    </TabsTabIcon>
                    Income
                  </TabsTab>
                  <TabsTab
                    value="transfer"
                    disabled={vm.editedTransaction() !== null && vm.kind() !== 'transfer'}
                    class="justify-center"
                  >
                    <TabsTabIcon>
                      <ArrowLeftRightIcon class="size-3.5" />
                    </TabsTabIcon>
                    Transfer
                  </TabsTab>
                </TabsList>

                <TabsPanel value="expense" class="flex flex-col gap-4 pt-4">
                  <Show
                    when={hasAccounts() || vm.editedTransaction()}
                    fallback={
                      <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-4 text-sm">
                        <p class="font-medium text-(--ui-foreground)">
                          Add an account before recording an expense.
                        </p>
                        <div>
                          <Link
                            to="/"
                            search={{ newAccount: '1' }}
                            onClick={() => vm.closeEdit()}
                            class="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--ui-primary) px-4 text-xs font-medium text-(--ui-primary-foreground) no-underline hover:opacity-90"
                          >
                            <PlusIcon class="size-3.5" />
                            Add account
                          </Link>
                        </div>
                      </div>
                    }
                  >
                    {renderAccountSelect('Account', vm.accountId, vm.setAccountId)}
                    {renderCategoryField('expense')}
                    {renderAmountField('Amount')}
                  </Show>
                </TabsPanel>

                <TabsPanel value="income" class="flex flex-col gap-4 pt-4">
                  <Show
                    when={hasAccounts() || vm.editedTransaction()}
                    fallback={
                      <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-4 text-sm">
                        <p class="font-medium text-(--ui-foreground)">
                          Add an account before recording income.
                        </p>
                        <div>
                          <Link
                            to="/"
                            search={{ newAccount: '1' }}
                            onClick={() => vm.closeEdit()}
                            class="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--ui-primary) px-4 text-xs font-medium text-(--ui-primary-foreground) no-underline hover:opacity-90"
                          >
                            <PlusIcon class="size-3.5" />
                            Add account
                          </Link>
                        </div>
                      </div>
                    }
                  >
                    {renderAccountSelect('Account', vm.accountId, vm.setAccountId)}
                    {renderCategoryField('income')}
                    {renderAmountField('Amount')}
                  </Show>
                </TabsPanel>

                <TabsPanel value="transfer" class="flex flex-col gap-4 pt-4">
                  <Show
                    when={canTransfer() || vm.editedTransaction()}
                    fallback={
                      <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-4 text-sm">
                        <p class="font-medium text-(--ui-foreground)">
                          Add a second Account to record a Transfer.
                        </p>
                        <p class="text-xs text-(--ui-muted-foreground)">
                          Transfers move money between two of your Accounts without counting as
                          income or spending.
                        </p>
                        <div>
                          <Link
                            to="/"
                            search={{ newAccount: '1' }}
                            onClick={() => vm.closeEdit()}
                            class="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--ui-primary) px-4 text-xs font-medium text-(--ui-primary-foreground) no-underline hover:opacity-90"
                          >
                            <PlusIcon class="size-3.5" />
                            Add account
                          </Link>
                        </div>
                      </div>
                    }
                  >
                    {renderAccountSelect('From', vm.accountId, (next) => {
                      const prev = vm.accountId();
                      vm.setAccountId(next);
                      if (next && next === vm.toAccountId()) {
                        vm.setToAccountId(prev);
                      }
                    })}
                    {renderAccountSelect('To', vm.toAccountId, vm.setToAccountId, vm.accountId)}
                    {renderAmountField('Amount sent')}

                    <Show when={vm.crossCurrency()}>
                      <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-3.5">
                        <Show when={page().rate}>
                          {(rate) => (
                            <div class="flex items-center justify-between gap-2 text-xs">
                              <span class="font-medium text-(--ui-muted-foreground)">
                                Live Exchange rate
                              </span>
                              <span class="font-semibold text-(--ui-foreground) tabular-nums">
                                US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')}
                              </span>
                            </div>
                          )}
                        </Show>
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
                      </div>
                    </Show>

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
                </TabsPanel>
              </Tabs>

              <Show when={!showTransferEmpty()}>
                <DateField
                  name="date"
                  label="Date"
                  required
                  defaultValue={vm.editedTransaction()?.date ?? page().today}
                />
                <Field name="note">
                  <FieldLabel>Note</FieldLabel>
                  <Input
                    maxlength={200}
                    placeholder="Optional note"
                    defaultValue={vm.editedTransaction()?.note ?? ''}
                  />
                </Field>

                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2 pt-1">
                  <DialogClose class="h-9 rounded-full px-4">Cancel</DialogClose>
                  <Button
                    type="submit"
                    data-variant="solid"
                    class="h-9 rounded-full px-4"
                    disabled={vm.pending()}
                  >
                    Save
                  </Button>
                </div>
              </Show>
            </Show>

            <Show when={vm.editedTransaction()?.kind === 'adjustment'}>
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
              <div class="flex justify-end gap-2 pt-1">
                <DialogClose class="h-9 rounded-full px-4">Cancel</DialogClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm.pending()}
                >
                  Save
                </Button>
              </div>
            </Show>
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
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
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
