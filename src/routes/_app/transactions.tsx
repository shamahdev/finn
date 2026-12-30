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
import { Input, InputClear, InputGroup } from '@ui-sdk/solid/input';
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
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { addDays } from '../../domain/schedule/recurrence';
import { netByCurrency } from '../../domain/transaction/period-summary';
import { buildSpendingHeatmap } from '../../domain/transaction/spending-heatmap';
import { useActionSheets } from '../../presentation/actions/action-sheets-context';
import { AccountBadge } from '../../presentation/components/account-badge';
import { AccountPicker } from '../../presentation/components/account-picker';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { FormMessage } from '../../presentation/components/form-message';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from '../../presentation/components/icons';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { SpendingHeatmap } from '../../presentation/components/spending-heatmap';
import { TransactionNote } from '../../presentation/components/transaction-note';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';
import { TemplateSheet } from '../../presentation/transactions/template-sheet';
import { TemplatesCard } from '../../presentation/transactions/templates-card';
import { createTemplatesViewModel } from '../../presentation/transactions/templates.view-model';
import { TransactionSheet } from '../../presentation/transactions/transaction-sheet';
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
  staticData: { title: 'Transactions' },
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
  const actions = useActionSheets();
  const privacy = usePrivacy();
  const vm = createTransactionsViewModel(page);
  const templatesVm = createTemplatesViewModel(page);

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

  const saveAsTemplate = (transaction: TransactionView) => {
    if (transaction.kind !== 'expense' && transaction.kind !== 'income') {
      return;
    }
    const { kind, accountId, categoryId, amount, note } = transaction;
    templatesVm.openFrom({
      name: (note || vm.categoryNamed(categoryId)?.name || '').slice(0, 50),
      kind,
      accountId,
      categoryId,
      amount,
      note,
    });
  };

  const signedAmount = (transaction: TransactionView) => {
    const currency = vm.currencyOf(transaction.accountId);
    const sign = transaction.kind === 'expense' || transaction.kind === 'transfer' ? -1 : 1;
    const prefix =
      transaction.kind === 'income' || (transaction.kind === 'adjustment' && transaction.amount > 0)
        ? '+'
        : '';
    return privacy.mask(`${prefix}${formatMoney(sign * transaction.amount, currency)}`);
  };

  // What the day added or took, or nothing for a day with only Transfers.
  const dayTotal = (transactions: ReadonlyArray<TransactionView>) =>
    netByCurrency(transactions, vm.currencyOf)
      .map(([currency, net]) => privacy.mask(`${net > 0 ? '+' : ''}${formatMoney(net, currency)}`))
      .join(' · ');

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

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        heading={vm.label()}
        detail={`${shortDate(vm.period().start)} to ${shortDate(vm.period().end)}`}
        navigation={
          <Toolbar
            aria-label="Period navigation"
            class="flex items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0.5"
          >
            <ToolbarButton
              aria-label="Previous Period"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void vm.goToPeriod(-1, search().account)}
            >
              <ChevronLeftIcon class="size-4" />
            </ToolbarButton>
            <ToolbarButton
              disabled={vm.isCurrentPeriod()}
              class="h-8 rounded-full border-0 px-2.5 text-xs font-medium"
              onClick={() => void vm.goToCurrentPeriod(search().account)}
            >
              Current
            </ToolbarButton>
            <ToolbarButton
              aria-label="Next Period"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void vm.goToPeriod(1, search().account)}
            >
              <ChevronRightIcon class="size-4" />
            </ToolbarButton>
          </Toolbar>
        }
        actions={
          <Button
            data-variant="solid"
            onClick={() => vm.openNew('expense', search().account)}
            class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
          >
            <PlusIcon class="size-4" />
            Record transaction
          </Button>
        }
      />

      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <div class="finn-split">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
          <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              {hasFilters() ? 'Income (filtered)' : 'Income'}
            </span>
            <span class="money text-base leading-snug text-(--finn-positive) wrap-anywhere sm:text-lg">
              {privacy.mask(incomeSummary())}
            </span>
          </div>
          <div class="finn-card flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 sm:py-3.5">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              {hasFilters() ? 'Spending (filtered)' : 'Spending'}
            </span>
            <span class="money text-base leading-snug wrap-anywhere sm:text-lg">
              {privacy.mask(expenseSummary())}
            </span>
          </div>
          <div class="finn-card col-span-2 flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:col-span-1 lg:col-span-2 sm:px-4 sm:py-3.5">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Transactions</span>
            <span class="money text-base sm:text-lg">
              {filteredTransactions().length}
              <Show when={hasFilters()}>
                <span class="ms-1.5 text-sm font-normal text-(--ui-muted-foreground)">
                  of {page().view.transactions.length}
                </span>
              </Show>
            </span>
          </div>
        </div>

        <section
          aria-labelledby="transactions-heading"
          class="finn-split-main flex min-w-0 flex-col gap-4"
        >
          <h2 id="transactions-heading" class="sr-only">
            Transactions list
          </h2>
          <div class="finn-card flex min-w-0 flex-col gap-3 p-3.5 sm:p-4">
            <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <InputGroup class="min-h-9 shrink-0 rounded-full ps-3 pe-2 sm:flex-1">
                <SearchIcon class="pointer-events-none size-4 shrink-0" />
                <Input
                  aria-label="Search transactions"
                  placeholder="Search category, account, amount, or note..."
                  autocapitalize="none"
                  autocorrect="off"
                  enterkeyhint="search"
                  value={query()}
                  onValueChange={setQuery}
                  class="min-h-0 min-w-0"
                />
                <InputClear aria-label="Clear search" class="rounded-full">
                  <XIcon class="size-3.5" />
                </InputClear>
              </InputGroup>
              <div class="w-full sm:w-52">
                <AccountPicker
                  ariaLabel="Filter by account"
                  accounts={page().accounts}
                  allOption={{ value: allAccountsSentinel, label: 'All accounts' }}
                  value={selectedAccountId()}
                  onValueChange={setSelectedAccount}
                />
              </div>
            </div>

            <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div class="scrollbar-none max-w-full min-w-0 overflow-x-auto">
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
                    <div class="flex items-baseline justify-between gap-3 px-1 text-xs text-(--ui-muted-foreground)">
                      <h3 class="font-medium">{groupDateLabel(group.date, page().today)}</h3>
                      <span class="money text-end">{dayTotal(group.items)}</span>
                    </div>
                    <ul class="finn-card flex flex-col divide-y divide-(--ui-border) overflow-hidden">
                      <For each={group.items}>
                        {(transaction) => {
                          const account = () => vm.accountNamed(transaction.accountId);
                          const isFee = () =>
                            transaction.kind === 'expense' && transaction.transferId !== null;
                          const isPositive = () =>
                            transaction.kind === 'income' ||
                            (transaction.kind === 'adjustment' && transaction.amount > 0);
                          return (
                            <li class="relative flex items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-(--ui-background)/70 sm:gap-3 sm:px-4">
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
                                  <Show
                                    when={!isFee()}
                                    fallback={
                                      <>
                                        <span class="truncate text-sm font-semibold">
                                          {describe(transaction)}
                                        </span>
                                        <StatusPill>Transfer fee</StatusPill>
                                      </>
                                    }
                                  >
                                    {/* The pseudo-element makes the whole row open the editor. */}
                                    <button
                                      type="button"
                                      aria-label={`Edit ${describe(transaction)}`}
                                      disabled={vm.pending()}
                                      class="flex min-w-0 text-start after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--ui-ring-border)"
                                      onClick={() => vm.openEdit(transaction)}
                                    >
                                      <span class="truncate text-sm font-semibold">
                                        {describe(transaction)}
                                      </span>
                                    </button>
                                  </Show>
                                </div>
                                <span class="truncate text-xs text-(--ui-muted-foreground)">
                                  {account()?.name ?? 'Deleted Account'}
                                  <TransactionNote transaction={transaction} />
                                </span>
                              </div>

                              <div class="money flex shrink-0 flex-col items-end">
                                <span
                                  class={`text-sm ${
                                    isPositive()
                                      ? 'text-(--finn-positive)'
                                      : 'text-(--ui-foreground)'
                                  }`}
                                >
                                  {signedAmount(transaction)}
                                </span>
                                <Show
                                  when={transaction.kind === 'transfer' ? transaction : undefined}
                                >
                                  {(transfer) => (
                                    <span class="text-xs text-(--ui-muted-foreground)">
                                      {privacy.mask(
                                        `+${formatMoney(
                                          transfer().toAmount,
                                          vm.currencyOf(transfer().toAccountId),
                                        )}`,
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
                                    class="relative -me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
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
                                    <Show
                                      when={
                                        transaction.kind === 'expense' ||
                                        transaction.kind === 'income'
                                      }
                                    >
                                      <MenuItem onSelect={() => saveAsTemplate(transaction)}>
                                        <MenuItemIcon>
                                          <CopyIcon />
                                        </MenuItemIcon>
                                        Save as template
                                      </MenuItem>
                                    </Show>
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

        <section
          aria-labelledby="period-insights-heading"
          class="flex min-w-0 flex-col gap-4 max-lg:pt-2"
        >
          <h2 id="period-insights-heading" class="text-base font-semibold">
            Period insights
          </h2>
          <TemplatesCard
            vm={templatesVm}
            templates={vm.templateChoices()}
            currencyOf={vm.currencyOf}
            onUse={vm.openTemplate}
          />
          <SpendingHeatmap
            heatmap={heatmap()}
            selectedDate={dayFilter()}
            onSelectDate={(date) => {
              setDayFilter(date);
              if (date) {
                document
                  .getElementById('transactions-heading')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
            }}
          />
          <div class="finn-card p-4 sm:p-5">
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
      </div>

      <TemplateSheet vm={templatesVm} categories={page().categories} />

      <TransactionSheet
        vm={vm}
        categories={page().categories}
        rate={page().rate}
        today={page().today}
        onAddAccount={() => actions.openAddAccount()}
      />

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
