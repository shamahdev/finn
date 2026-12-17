import { Link, createFileRoute, useNavigate } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/solid/collapsible';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { Separator } from '@ui-sdk/solid/separator';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { toast } from '@ui-sdk/solid/toast';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { ParentProps } from 'solid-js';

import type { BudgetItemView, BudgetStatus } from '../../domain/budget/budget-summary';
import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney, splitMoneyParts } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel } from '../../domain/period/period';
import { AccountDetailSheet } from '../../presentation/accounts/account-detail-sheet';
import { AccountDialogs } from '../../presentation/accounts/account-dialogs';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import { useActionSheets } from '../../presentation/actions/action-sheets-context';
import { AccountBadge } from '../../presentation/components/account-badge';
import {
  AccountCardSurface,
  accountBrandTheme,
} from '../../presentation/components/account-card-theme';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../../presentation/components/action-sheet';
import { CategoryBreakdown } from '../../presentation/components/category-breakdown';
import { FormMessage } from '../../presentation/components/form-message';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ContactlessIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TargetIcon,
  TrashIcon,
  XIcon,
} from '../../presentation/components/icons';
import { NetWorthChart } from '../../presentation/components/net-worth-chart';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { EmptyState, StatusPill } from '../../presentation/components/ui-primitives';
import { getHome } from '../../presentation/home/home.functions';

type HomeSearch = {
  newAccount?: '1';
};

export const Route = createFileRoute('/_app/')({
  validateSearch: (search: { newAccount?: unknown }): HomeSearch =>
    search.newAccount === '1' || search.newAccount === true ? { newAccount: '1' } : {},
  head: () => ({ meta: [{ title: 'Home · Finn' }] }),
  loader: () => getHome(),
  component: Home,
});

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

type TotalItem = {
  categoryId: string;
  name: string;
  total: number;
  currency: Currency;
};

const sumByCurrency = (items: ReadonlyArray<TotalItem>) => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.total);
  }
  return [...totals.entries()];
};

const formatCurrencySummary = (entries: ReadonlyArray<[Currency, number]>) =>
  entries.length === 0
    ? formatMoney(0, 'IDR')
    : entries.map(([currency, amount]) => formatMoney(amount, currency)).join(' + ');

function SectionCard(
  props: ParentProps<{
    title: string;
    to: string;
    search?: Record<string, string | undefined>;
    linkLabel?: string;
    id: string;
    class?: string;
  }>,
) {
  return (
    <section
      class={`flex min-w-0 flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs ${props.class ?? ''}`}
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id={props.id} class="text-base font-semibold">
          {props.title}
        </h2>
        <Link
          to={props.to}
          search={props.search}
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <span>{props.linkLabel ?? 'See all'}</span>
          <ArrowRightIcon class="size-3.5" />
        </Link>
      </div>
      {props.children}
    </section>
  );
}

const budgetSeverity = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 3;
    case 'near_limit':
      return 2;
    case 'on_track':
      return 1;
    default:
      return 0;
  }
};

const budgetMeterClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'bg-(--finn-danger)';
    case 'near_limit':
      return 'bg-(--finn-warning-indicator)';
    default:
      return '';
  }
};

const copyAccountNumber = (event: MouseEvent, value: string) => {
  event.preventDefault();
  event.stopPropagation();
  void navigator.clipboard.writeText(value).then(
    () => toast.success('Account number copied'),
    () => toast.error('Could not copy account number'),
  );
};

function Home() {
  const home = Route.useLoaderData();
  const search = Route.useSearch();
  const routeNavigate = Route.useNavigate();
  const navigate = useNavigate();
  const actions = useActionSheets();
  const privacy = usePrivacy();

  const [detailAccountId, setDetailAccountId] = createSignal<string | null>(null);
  const [pickingAdjustAccount, setPickingAdjustAccount] = createSignal(false);

  const accountsData = createMemo(() => ({
    accounts: home().allAccounts,
    defaultCurrency: home().defaultCurrency,
  }));
  const accountVm = createAccountsViewModel(accountsData, {
    onSaved: () => actions.markContextStale(),
  });

  const detailAccount = createMemo(
    () => home().accounts.find((account) => account.id === detailAccountId()) ?? null,
  );
  const detailAccountIsProtectedCash = createMemo(() => {
    const account = detailAccount();
    return account ? accountVm.isProtectedCash(account) : false;
  });
  const detailTransactions = createMemo(() => {
    const id = detailAccountId();
    return id ? (home().recentTransactionsByAccount[id] ?? []) : [];
  });

  const openHeroAdjust = () => {
    const activeAccounts = home().accounts;
    if (activeAccounts.length === 0) {
      return;
    }
    if (activeAccounts.length === 1 && activeAccounts[0]) {
      accountVm.openAdjust(activeAccounts[0]);
      return;
    }
    setPickingAdjustAccount(true);
  };

  createEffect(
    () => search().newAccount,
    (requested) => {
      if (requested === '1') {
        accountVm.openAdd();
        void routeNavigate({ search: {}, replace: true });
      }
    },
  );

  const expenses = createMemo(() => home().totals.filter((t) => t.kind === 'expense'));
  const incomes = createMemo(() => home().totals.filter((t) => t.kind === 'income'));
  const expenseSummary = createMemo(() => formatCurrencySummary(sumByCurrency(expenses())));
  const incomeSummary = createMemo(() => formatCurrencySummary(sumByCurrency(incomes())));
  const categoriesById = createMemo(() => categoryMap(home().categories));

  const topBudgets = createMemo<ReadonlyArray<BudgetItemView>>(() => {
    const items = home().budgets.branches.flatMap((b) => [
      ...(b.parentBudget ? [b.parentBudget] : []),
      ...b.children,
    ]);
    return [...items]
      .sort(
        (a, b) =>
          budgetSeverity(b.status) - budgetSeverity(a.status) ||
          (b.percent ?? -1) - (a.percent ?? -1),
      )
      .slice(0, 4);
  });

  const describeTx = (tx: ReturnType<typeof home>['recentTransactions'][number]) => {
    switch (tx.kind) {
      case 'transfer':
        return `Transfer to ${tx.toAccountName ?? 'Deleted Account'}`;
      case 'adjustment':
        return 'Balance adjustment';
      case 'expense':
      case 'income': {
        const category = categoriesById().get(tx.categoryId);
        return category ? categoryDisplayName(category, categoriesById()) : 'Deleted Category';
      }
    }
  };

  return (
    <div class="flex flex-col gap-7">
      <FormMessage
        error={
          accountVm.editing() || accountVm.removing() || accountVm.adjusting()
            ? ''
            : accountVm.error()
        }
      />

      <section
        aria-labelledby="hero-balance-heading"
        class="flex flex-col gap-5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs sm:p-6"
      >
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-1.5">
            <h1 id="hero-balance-heading" class="text-sm font-medium text-(--ui-muted-foreground)">
              Total net worth
            </h1>
            <HelpTooltip label="About net worth">
              Account balances minus remaining debt, with USD converted at the latest exchange rate.
            </HelpTooltip>
          </div>

          <p class="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            <Show
              when={home().netWorth !== null}
              fallback={<span class="text-(--ui-muted-foreground)">Unavailable</span>}
            >
              <Show
                when={!privacy.hideNumbers()}
                fallback={<span>{privacy.money(home().netWorth ?? 0, 'IDR')}</span>}
              >
                {(() => {
                  const parts = splitMoneyParts(home().netWorth ?? 0, 'IDR');
                  return (
                    <>
                      <Show when={parts.prefix}>
                        <span class="font-medium text-(--ui-muted-foreground)">{parts.prefix}</span>
                      </Show>
                      <span>{parts.main}</span>
                      <Show when={parts.suffix}>
                        <span class="font-medium text-(--ui-muted-foreground)">{parts.suffix}</span>
                      </Show>
                    </>
                  );
                })()}
              </Show>
            </Show>
          </p>

          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-(--ui-muted-foreground)">
            <Show when={home().netWorthHistory.delta !== null}>
              {(() => {
                const delta = home().netWorthHistory.delta ?? 0;
                const pct = home().netWorthHistory.deltaPercent;
                const positive = delta >= 0;
                return (
                  <span
                    class={`font-medium tabular-nums ${
                      positive ? 'text-(--finn-positive)' : 'text-(--finn-danger)'
                    }`}
                  >
                    {privacy.mask(
                      `${positive ? '+' : ''}${formatMoney(delta, 'IDR')}${pct !== null ? ` (${positive ? '+' : ''}${pct}%)` : ''}`,
                    )}{' '}
                    vs last period
                  </span>
                );
              })()}
            </Show>
            <Show when={home().netWorthHistory.delta !== null}>
              <span aria-hidden="true">·</span>
            </Show>
            <span>
              {periodLabel(home().period)} ({compactDate(home().period.start)} to{' '}
              {compactDate(home().period.end)})
            </span>
            <Show when={home().exchangeRate}>
              {(rate) => (
                <>
                  <span aria-hidden="true">·</span>
                  <span class="tabular-nums">
                    US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')}
                  </span>
                </>
              )}
            </Show>
          </div>
        </div>

        <div
          role="group"
          aria-label="Quick actions"
          class="grid grid-cols-4 gap-2 sm:max-w-sm sm:gap-3"
        >
          <button
            type="button"
            onClick={() => actions.openTransaction({ kind: 'expense' })}
            class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
          >
            <span class="flex size-12 items-center justify-center rounded-full bg-(--ui-primary) text-(--ui-primary-foreground) shadow-2xs transition-transform group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none">
              <ArrowUpRightIcon class="size-5" />
            </span>
            <span class="text-xs font-medium text-(--ui-foreground)">Expense</span>
          </button>
          <button
            type="button"
            onClick={() => actions.openTransaction({ kind: 'income' })}
            class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
          >
            <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-colors group-hover:bg-(--ui-muted)">
              <ArrowDownLeftIcon class="size-5" />
            </span>
            <span class="text-xs font-medium text-(--ui-foreground)">Income</span>
          </button>
          <button
            type="button"
            onClick={() => actions.openTransaction({ kind: 'transfer' })}
            class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
          >
            <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-colors group-hover:bg-(--ui-muted)">
              <ArrowLeftRightIcon class="size-5" />
            </span>
            <span class="text-xs font-medium text-(--ui-foreground)">Transfer</span>
          </button>
          <button
            type="button"
            disabled={home().accounts.length === 0}
            onClick={openHeroAdjust}
            class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-colors group-hover:bg-(--ui-muted) group-disabled:group-hover:bg-(--ui-background)">
              <SlidersHorizontalIcon class="size-5" />
            </span>
            <span class="text-xs font-medium text-(--ui-foreground)">Adjust</span>
          </button>
        </div>

        <Link
          to="/transactions"
          search={{ kind: 'expense' }}
          class="flex items-center justify-between gap-3 rounded-xl border border-(--ui-border) bg-(--ui-background) px-3.5 py-2.5 text-sm text-inherit no-underline transition-colors hover:bg-(--ui-muted)"
        >
          <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Spent this period</span>
            <span class="font-semibold tabular-nums">{privacy.mask(expenseSummary())}</span>
            <Show when={home().spendingComparison.deltaPercent !== null}>
              {(() => {
                const pct = home().spendingComparison.deltaPercent ?? 0;
                const decreased = pct <= 0;
                return (
                  <>
                    <span aria-hidden="true" class="text-(--ui-muted-foreground)">
                      ·
                    </span>
                    <span
                      class={`text-xs font-medium tabular-nums ${
                        decreased ? 'text-(--finn-positive)' : 'text-(--finn-danger)'
                      }`}
                    >
                      {privacy.mask(`${pct > 0 ? '+' : ''}${pct}%`, '••%')} vs last period
                    </span>
                  </>
                );
              })()}
            </Show>
          </div>
          <ChevronRightIcon class="size-4 shrink-0 text-(--ui-muted-foreground)" />
        </Link>

        <div class="grid gap-3 sm:grid-cols-2">
          <Link
            to="/transactions"
            search={{ kind: 'income' }}
            class="flex flex-col gap-0.5 rounded-xl bg-(--ui-background) px-4 py-3 text-inherit no-underline transition-colors hover:bg-(--ui-muted)"
          >
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Income this period</span>
            <span class="truncate text-lg font-semibold text-(--finn-positive) tabular-nums">
              {privacy.mask(incomeSummary())}
            </span>
          </Link>
          <Link
            to="/budgets"
            search={{}}
            class="flex flex-col gap-0.5 rounded-xl bg-(--ui-background) px-4 py-3 text-inherit no-underline transition-colors hover:bg-(--ui-muted)"
          >
            <span class="text-xs font-medium text-(--ui-muted-foreground)">
              {home().budgets.totalDailySafeToSpend !== null ? 'Safe to spend' : 'Budgets'}
            </span>
            <span class="truncate text-lg font-semibold tabular-nums">
              {home().budgets.totalDailySafeToSpend !== null
                ? `${privacy.money(home().budgets.totalDailySafeToSpend ?? 0, home().budgets.defaultCurrency)}/day`
                : (home().budgets.totalBudgeted ?? 0) > 0
                  ? home().budgets.totalSpent === null || home().budgets.totalBudgeted === null
                    ? 'Unavailable'
                    : privacy.mask(
                        `${Math.round(((home().budgets.totalSpent ?? 0) / (home().budgets.totalBudgeted ?? 1)) * 100)}% used`,
                        '••%',
                      )
                  : 'Set a budget'}
            </span>
            <Show when={home().budgets.totalDailySafeToSpend !== null}>
              <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
                {privacy.mask(`${home().budgets.totalPercent ?? 0}%`, '••%')} used ·{' '}
                {home().budgets.daysRemaining}d left
              </span>
            </Show>
          </Link>
        </div>
      </section>

      <section aria-labelledby="home-accounts-strip" class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <h2 id="home-accounts-strip" class="text-base font-semibold">
            Accounts
          </h2>
          <Button
            data-variant="ghost"
            class="h-8 rounded-full px-3 text-xs font-medium"
            onClick={() => accountVm.openAdd()}
          >
            <PlusIcon class="size-3.5" />
            Add account
          </Button>
        </div>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <For each={home().accounts}>
            {(account) => {
              const protectedCash = () => accountVm.isProtectedCash(account);
              const theme = () => accountBrandTheme(account.preset, account.color);
              const isDark = () => theme().ink === 'dark';
              const pillClass = () =>
                isDark() ? 'bg-black/10 text-[#191815]' : 'bg-white/18 text-white backdrop-blur-xs';
              const menuTriggerClass = () =>
                isDark()
                  ? '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#191815]/75 hover:bg-black/10 hover:text-[#191815]'
                  : '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-white/80 hover:bg-white/15 hover:text-white';
              const mutedTextClass = () => (isDark() ? 'text-[#191815]/75' : 'text-white/80');
              return (
                <article class="flex">
                  <AccountCardSurface
                    preset={account.preset}
                    color={account.color}
                    class="relative min-h-44 w-full p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <button
                      type="button"
                      aria-label={`View ${account.name} details`}
                      onClick={() => setDetailAccountId(account.id)}
                      class="absolute inset-0 z-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                    />
                    <div class="pointer-events-none relative z-10 flex items-start justify-between gap-2">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <AccountBadge
                          preset={account.preset}
                          icon={account.icon}
                          color={account.color}
                          size="lg"
                        />
                        <div class="flex min-w-0 flex-col">
                          <span class="flex items-center gap-1.5 truncate text-sm font-semibold tracking-tight">
                            <span class="truncate">{account.name}</span>
                            <Show when={protectedCash()}>
                              <span
                                class={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                              >
                                Default
                              </span>
                            </Show>
                          </span>
                          <span class={`truncate text-[11px] ${mutedTextClass()}`}>
                            {account.label ?? theme().tagline}
                          </span>
                        </div>
                      </div>
                      <div class="pointer-events-auto flex shrink-0 items-center gap-1">
                        <Show when={account.preset !== 'cash'}>
                          <ContactlessIcon class={`size-4 ${mutedTextClass()}`} />
                        </Show>
                        <span
                          class={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass()}`}
                        >
                          {account.currency}
                        </span>
                        <Menu>
                          <MenuTrigger
                            aria-label={`Actions for ${account.name}`}
                            disabled={accountVm.pending()}
                            class={menuTriggerClass()}
                          >
                            <MoreHorizontalIcon class="size-4" />
                          </MenuTrigger>
                          <MenuContent align="end">
                            <MenuItem onSelect={() => setDetailAccountId(account.id)}>
                              <MenuItemIcon>
                                <ArrowRightIcon />
                              </MenuItemIcon>
                              Card details
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem
                              onSelect={() =>
                                actions.openTransaction({ kind: 'expense', accountId: account.id })
                              }
                            >
                              <MenuItemIcon>
                                <PlusIcon />
                              </MenuItemIcon>
                              Record transaction
                            </MenuItem>
                            <MenuItem onSelect={() => accountVm.openAdjust(account)}>
                              <MenuItemIcon>
                                <SlidersHorizontalIcon />
                              </MenuItemIcon>
                              Adjust balance
                            </MenuItem>
                            <MenuItem onSelect={() => accountVm.openEdit(account)}>
                              <MenuItemIcon>
                                <PencilIcon />
                              </MenuItemIcon>
                              Edit account
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem
                              onSelect={() => void accountVm.toggleDefault(account, 'expense')}
                            >
                              <MenuItemIcon>
                                <ArrowUpRightIcon />
                              </MenuItemIcon>
                              {account.isDefaultExpense
                                ? 'Remove default expense'
                                : 'Set as default expense'}
                            </MenuItem>
                            <MenuItem
                              onSelect={() => void accountVm.toggleDefault(account, 'income')}
                            >
                              <MenuItemIcon>
                                <ArrowDownLeftIcon />
                              </MenuItemIcon>
                              {account.isDefaultIncome
                                ? 'Remove default income'
                                : 'Set as default income'}
                            </MenuItem>
                            <Show when={!protectedCash()}>
                              <MenuSeparator />
                              <MenuItem
                                class="text-(--finn-danger)"
                                onSelect={() => accountVm.openRemove(account)}
                              >
                                <MenuItemIcon>
                                  <TrashIcon />
                                </MenuItemIcon>
                                Archive or delete
                              </MenuItem>
                            </Show>
                          </MenuContent>
                        </Menu>
                      </div>
                    </div>
                    <div class="pointer-events-none relative z-10 mt-5 flex flex-col gap-2">
                      <span class="truncate text-2xl font-semibold tracking-tight tabular-nums">
                        {privacy.money(account.balance, account.currency)}
                      </span>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <Show
                          when={account.accountNumber}
                          fallback={
                            <span class={`text-[11px] ${mutedTextClass()}`}>
                              {account.currency} account
                            </span>
                          }
                        >
                          {(num) => (
                            <button
                              type="button"
                              onClick={(event) => copyAccountNumber(event, num())}
                              aria-label={`Copy ${account.name} account number`}
                              title="Copy account number"
                              class={`pointer-events-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] tracking-wider tabular-nums transition-colors ${pillClass()}`}
                            >
                              <span>{privacy.accountNumber(num())}</span>
                              <CopyIcon class="size-3 opacity-80" />
                            </button>
                          )}
                        </Show>
                        <Show when={account.isDefaultExpense || account.isDefaultIncome}>
                          <div class="flex flex-wrap items-center gap-1">
                            <Show when={account.isDefaultExpense}>
                              <span
                                class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                              >
                                Default expense
                              </span>
                            </Show>
                            <Show when={account.isDefaultIncome}>
                              <span
                                class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                              >
                                Default income
                              </span>
                            </Show>
                          </div>
                        </Show>
                      </div>
                    </div>
                  </AccountCardSurface>
                </article>
              );
            }}
          </For>
          <button
            type="button"
            onClick={() => accountVm.openAdd()}
            class="flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-(--ui-border) bg-(--ui-surface)/60 p-4 text-sm font-medium text-(--ui-muted-foreground) transition-colors hover:border-(--ui-ring-border) hover:bg-(--ui-surface) hover:text-(--ui-foreground)"
          >
            <span class="flex size-9 items-center justify-center rounded-full bg-(--ui-muted) text-(--ui-foreground)">
              <PlusIcon class="size-4" />
            </span>
            <span>Add account</span>
          </button>
        </div>

        <Show when={home().archivedAccounts.length > 0}>
          <Collapsible>
            <CollapsibleTrigger class="group inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-(--ui-muted-foreground) hover:text-(--ui-foreground)">
              <span>Archived accounts ({home().archivedAccounts.length})</span>
              <ChevronDownIcon class="size-3.5 transition-transform group-data-open:rotate-180" />
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <ul class="mt-2 flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
                <For each={home().archivedAccounts}>
                  {(account) => (
                    <li class="flex flex-wrap items-center gap-3 px-4 py-3">
                      <AccountBadge
                        preset={account.preset}
                        icon={account.icon}
                        color={account.color}
                      />
                      <div class="flex min-w-0 flex-1 flex-col">
                        <span class="truncate text-sm font-medium">{account.name}</span>
                        <span class="text-xs text-(--ui-muted-foreground)">{account.currency}</span>
                      </div>
                      <span class="shrink-0 text-sm font-semibold tabular-nums">
                        {privacy.money(account.balance, account.currency)}
                      </span>
                      <Button
                        class="h-8 rounded-full px-3 text-xs"
                        disabled={accountVm.pending()}
                        onClick={() => accountVm.restore(account)}
                      >
                        <RotateCcwIcon class="size-3.5" />
                        Restore
                      </Button>
                    </li>
                  )}
                </For>
              </ul>
            </CollapsiblePanel>
          </Collapsible>
        </Show>
      </section>

      <div class="grid gap-6 lg:grid-cols-12">
        <div class="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <SectionCard title="Recent transactions" to="/transactions" id="home-recent">
            <Show
              when={home().recentTransactions.length > 0}
              fallback={
                <EmptyState
                  icon={<ArrowLeftRightIcon class="size-5" />}
                  title="No transactions this period"
                  description="Record an expense, income, or transfer to see your activity here."
                  action={
                    <Button
                      data-variant="solid"
                      class="h-9 rounded-full px-4"
                      onClick={() => actions.openTransaction({ kind: 'expense' })}
                    >
                      <PlusIcon class="size-4" />
                      Record transaction
                    </Button>
                  }
                  class="border-0 bg-(--ui-background) py-8"
                />
              }
            >
              <ul class="flex flex-col divide-y divide-(--ui-border)">
                <For each={home().recentTransactions}>
                  {(tx) => {
                    const isPositive = () =>
                      tx.kind === 'income' || (tx.kind === 'adjustment' && tx.amount > 0);
                    const signed = () => {
                      const sign = tx.kind === 'expense' || tx.kind === 'transfer' ? -1 : 1;
                      return privacy.mask(
                        `${isPositive() ? '+' : ''}${formatMoney(sign * tx.amount, tx.currency)}`,
                      );
                    };
                    return (
                      <li class="py-1 first:pt-0 last:pb-0">
                        <Link
                          to="/transactions"
                          search={{ account: tx.accountId }}
                          class="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 text-inherit no-underline transition-colors hover:bg-(--ui-background)"
                        >
                          <div class="relative shrink-0">
                            <AccountBadge
                              preset={tx.accountPreset}
                              icon={tx.accountIcon}
                              color={tx.accountColor}
                            />
                            <span
                              aria-hidden="true"
                              class={`absolute -end-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full border-2 border-(--ui-surface) ${
                                tx.kind === 'income'
                                  ? 'bg-(--finn-positive-bg) text-(--finn-positive)'
                                  : tx.kind === 'transfer'
                                    ? 'bg-(--ui-muted) text-(--ui-foreground)'
                                    : 'bg-(--ui-foreground) text-white'
                              }`}
                            >
                              <Show
                                when={tx.kind === 'income'}
                                fallback={
                                  <Show
                                    when={tx.kind === 'transfer'}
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
                            <span class="truncate text-sm font-semibold">{describeTx(tx)}</span>
                            <span class="truncate text-xs text-(--ui-muted-foreground)">
                              {tx.accountName} · {compactDate(tx.date)}
                              {tx.note ? ` · ${tx.note}` : ''}
                            </span>
                          </div>
                          <div class="flex shrink-0 flex-col items-end tabular-nums">
                            <span
                              class={`text-sm font-semibold ${
                                isPositive() ? 'text-(--finn-positive)' : 'text-(--ui-foreground)'
                              }`}
                            >
                              {signed()}
                            </span>
                            <Show when={tx.kind === 'transfer' && tx.toCurrency}>
                              <span class="text-xs text-(--ui-muted-foreground)">
                                {privacy.mask(
                                  `+${formatMoney(
                                    tx.kind === 'transfer' ? tx.toAmount : 0,
                                    tx.toCurrency ?? 'IDR',
                                  )}`,
                                )}
                              </span>
                            </Show>
                          </div>
                        </Link>
                      </li>
                    );
                  }}
                </For>
              </ul>
            </Show>
          </SectionCard>

          <NetWorthChart history={home().netWorthHistory} />
        </div>

        <div class="flex min-w-0 flex-col gap-6 lg:col-span-5">
          <SectionCard title="Budgets" to="/budgets" linkLabel="Manage" id="home-budgets">
            <Show
              when={home().budgets.branches.length > 0}
              fallback={
                <EmptyState
                  icon={<TargetIcon class="size-5" />}
                  title="No budgets set"
                  description="Set monthly spending limits to see your daily safe-to-spend allowance."
                  action={
                    <Button
                      class="h-9 rounded-full px-4"
                      onClick={() => void navigate({ to: '/budgets', search: {} })}
                    >
                      Set a budget
                    </Button>
                  }
                  class="border-0 bg-(--ui-background) py-7"
                />
              }
            >
              <div class="flex flex-col gap-4">
                <Show when={(home().budgets.totalBudgeted ?? 0) > 0}>
                  <Meter
                    value={Math.min(
                      home().budgets.totalSpent ?? 0,
                      home().budgets.totalBudgeted ?? 1,
                    )}
                    min={0}
                    max={home().budgets.totalBudgeted ?? 1}
                    format={() =>
                      home().budgets.totalSpent === null || home().budgets.totalBudgeted === null
                        ? 'Unavailable'
                        : `${privacy.money(home().budgets.totalSpent ?? 0, home().budgets.defaultCurrency)} / ${privacy.money(home().budgets.totalBudgeted ?? 0, home().budgets.defaultCurrency)}`
                    }
                  >
                    <MeterLabel class="text-sm font-semibold">Total budgeted</MeterLabel>
                    <MeterValue class="text-xs font-medium tabular-nums" />
                    <MeterTrack class="relative">
                      <MeterIndicator class={budgetMeterClass(home().budgets.totalStatus)} />
                      <Show when={home().budgets.isCurrentPeriod}>
                        <span
                          aria-hidden="true"
                          style={{ left: `${home().budgets.timeProgressPercent}%` }}
                          class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/60"
                        />
                      </Show>
                    </MeterTrack>
                  </Meter>
                </Show>
                <Separator />
                <ul class="flex flex-col gap-3">
                  <For each={topBudgets()}>
                    {(item) => (
                      <li>
                        <Meter
                          value={Math.min(item.spent ?? 0, item.limit)}
                          min={0}
                          max={item.limit}
                          format={() =>
                            item.spent === null
                              ? 'Unavailable'
                              : `${privacy.money(item.spent, item.currency)} / ${privacy.money(item.limit, item.currency)}`
                          }
                        >
                          <MeterLabel class="text-xs font-medium">{item.name}</MeterLabel>
                          <MeterValue class="text-xs tabular-nums" />
                          <MeterTrack>
                            <MeterIndicator class={budgetMeterClass(item.status)} />
                          </MeterTrack>
                        </Meter>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
            </Show>
          </SectionCard>

          <SectionCard title="Cashflow" to="/transactions" id="home-period">
            <Tabs defaultValue="expense">
              <TabsList aria-label="Cashflow breakdown">
                <TabsTab value="expense">Spending</TabsTab>
                <TabsTab value="income">Income</TabsTab>
              </TabsList>
              <TabsPanel value="expense" class="pt-3">
                <CategoryBreakdown
                  items={expenses()}
                  categories={home().categories}
                  emptyText="No spending this period."
                />
              </TabsPanel>
              <TabsPanel value="income" class="pt-3">
                <CategoryBreakdown
                  items={incomes()}
                  categories={home().categories}
                  emptyText="No income this period."
                />
              </TabsPanel>
            </Tabs>
          </SectionCard>
        </div>
      </div>

      <div class="grid gap-6 md:grid-cols-2">
        <SectionCard
          title="Upcoming paydays"
          to="/bills"
          search={{ tab: 'salaries' }}
          linkLabel="Salaries"
          id="home-paydays"
        >
          <Show
            when={home().nextPaydays.length > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">
                <button
                  type="button"
                  onClick={() => actions.openAddSalary()}
                  class="font-medium text-(--ui-foreground) underline"
                >
                  Add a salary
                </button>{' '}
                to see paydays and the installments each one funds.
              </p>
            }
          >
            <ul class="flex flex-col gap-2 text-sm">
              <For each={home().nextPaydays}>
                {(payday) => (
                  <li class="flex items-center justify-between gap-4 rounded-xl bg-(--ui-background) px-3 py-2">
                    <span class="font-semibold">{payday.name}</span>
                    <span class="text-xs font-medium text-(--ui-muted-foreground)">
                      {shortDate(payday.date)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
            <Show when={home().paydayGroups.length > 0}>
              <Separator />
              <For each={home().paydayGroups}>
                {(group) => (
                  <div class="flex flex-col gap-1.5 text-sm">
                    <h3 class="text-xs font-semibold tracking-wide text-(--ui-muted-foreground) uppercase">
                      {group.label} funds
                    </h3>
                    <ul class="flex flex-col gap-1.5">
                      <For each={group.items}>
                        {(item) => (
                          <li class="flex items-center justify-between gap-4">
                            <span class="min-w-0">
                              <span class="font-medium">{item.debtName}</span>
                              <span class="text-xs text-(--ui-muted-foreground)">
                                {' '}
                                · due {shortDate(item.dueDate)}
                              </span>
                              <Show when={item.overdue}>
                                <StatusPill tone="danger" class="ms-2">
                                  Overdue
                                </StatusPill>
                              </Show>
                            </span>
                            <span class="shrink-0 font-semibold tabular-nums">
                              {privacy.money(item.amount, item.currency)}
                            </span>
                          </li>
                        )}
                      </For>
                    </ul>
                  </div>
                )}
              </For>
            </Show>
          </Show>
        </SectionCard>

        <SectionCard
          title="Upcoming subscriptions"
          to="/bills"
          search={{ tab: 'subscriptions' }}
          linkLabel="Manage"
          id="home-subscriptions"
        >
          <Show
            when={home().subscriptions.length > 0}
            fallback={
              <p class="text-sm text-(--ui-muted-foreground)">
                No subscriptions due.{' '}
                <button
                  type="button"
                  onClick={() => actions.openAddSubscription()}
                  class="font-medium text-(--ui-foreground) underline"
                >
                  Add one
                </button>
                .
              </p>
            }
          >
            <ul class="flex flex-col divide-y divide-(--ui-border) text-sm">
              <For each={home().subscriptions}>
                {(subscription) => (
                  <li class="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                    <div class="flex min-w-0 flex-col">
                      <span class="truncate font-semibold">{subscription.name}</span>
                      <span class="text-xs text-(--ui-muted-foreground)">
                        {subscription.nextDue
                          ? `Due ${shortDate(subscription.nextDue)}`
                          : 'No upcoming date'}
                      </span>
                    </div>
                    <span class="shrink-0 font-semibold tabular-nums">
                      {privacy.money(subscription.charge, subscription.currency)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </SectionCard>
      </div>

      <AccountDetailSheet
        account={detailAccount()}
        onOpenChange={(open) => {
          if (!open) {
            setDetailAccountId(null);
          }
        }}
        transactions={detailTransactions()}
        categoriesById={categoriesById()}
        isProtectedCash={detailAccountIsProtectedCash()}
        onRecordTransaction={(account, kind) => {
          setDetailAccountId(null);
          actions.openTransaction({ kind, accountId: account.id });
        }}
        onAdjustBalance={(account) => {
          setDetailAccountId(null);
          accountVm.openAdjust(account);
        }}
        onEditAccount={(account) => {
          setDetailAccountId(null);
          accountVm.openEdit(account);
        }}
      />

      <ActionSheet
        open={pickingAdjustAccount()}
        onOpenChange={(open) => setPickingAdjustAccount(open)}
      >
        <div class="flex flex-col gap-4 pb-2">
          <div class="flex items-start justify-between gap-3">
            <div class="flex flex-col gap-0.5">
              <ActionSheetTitle class="text-lg font-semibold">Adjust balance</ActionSheetTitle>
              <ActionSheetDescription class="text-xs text-(--ui-muted-foreground)">
                Choose an account to reconcile its current balance.
              </ActionSheetDescription>
            </div>
            <ActionSheetClose
              aria-label="Close adjust balance picker"
              class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-(--ui-muted) p-0 text-(--ui-muted-foreground) hover:text-(--ui-foreground)"
            >
              <XIcon class="size-4" />
            </ActionSheetClose>
          </div>
          <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-background)">
            <For each={home().accounts}>
              {(account) => (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setPickingAdjustAccount(false);
                      accountVm.openAdjust(account);
                    }}
                    class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-(--ui-muted) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                  >
                    <AccountBadge
                      preset={account.preset}
                      icon={account.icon}
                      color={account.color}
                    />
                    <div class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate text-sm font-semibold">{account.name}</span>
                      <span class="text-xs text-(--ui-muted-foreground)">{account.currency}</span>
                    </div>
                    <span class="shrink-0 text-sm font-semibold tabular-nums">
                      {privacy.money(account.balance, account.currency)}
                    </span>
                    <ChevronRightIcon class="size-4 shrink-0 text-(--ui-muted-foreground)" />
                  </button>
                </li>
              )}
            </For>
          </ul>
        </div>
      </ActionSheet>

      <AccountDialogs vm={accountVm} />
    </div>
  );
}
