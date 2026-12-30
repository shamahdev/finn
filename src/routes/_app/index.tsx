import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/solid/collapsible';
import { Toggle } from '@ui-sdk/solid/toggle';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type { BillItem } from '../../domain/bills/bills-calendar';
import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney, splitMoneyParts } from '../../domain/money/amounts';
import { AccountDetailSheet } from '../../presentation/accounts/account-detail-sheet';
import { AccountDialogs } from '../../presentation/accounts/account-dialogs';
import { AccountStack } from '../../presentation/accounts/account-stack';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import { useActionSheets } from '../../presentation/actions/action-sheets-context';
import { BillRow } from '../../presentation/bills/bill-row';
import { BillsMonthGrid } from '../../presentation/bills/bills-month-grid';
import { AccountBadge } from '../../presentation/components/account-badge';
import {
  ActionSheet,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../../presentation/components/action-sheet';
import { FormMessage } from '../../presentation/components/form-message';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  EyeOffIcon,
} from '../../presentation/components/icons';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { ImportMark } from '../../presentation/components/import-mark';
import { SectionCard } from '../../presentation/components/section-card';
import { TransactionNote } from '../../presentation/components/transaction-note';
import { EmptyState } from '../../presentation/components/ui-primitives';
import { getHome } from '../../presentation/home/home.functions';
import { StatementImportSheet } from '../../presentation/statements/statement-import-sheet';
import { createStatementImportViewModel } from '../../presentation/statements/statement-import.view-model';

type HomeSearch = {
  newAccount?: '1';
  month?: string;
};

export const Route = createFileRoute('/_app/')({
  validateSearch: (search: { newAccount?: unknown; month?: unknown }): HomeSearch => {
    const result: HomeSearch = {};
    if (search.newAccount === '1' || search.newAccount === true) {
      result.newAccount = '1';
    }
    if (typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)) {
      result.month = search.month;
    }
    return result;
  },
  head: () => ({ meta: [{ title: 'Home · Finn' }] }),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: ({ deps }) => getHome({ data: { month: deps.month } }),
  component: Home,
});

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function Home() {
  const home = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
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

  const importVm = createStatementImportViewModel();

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
        void navigate({ search: (prev) => ({ month: prev.month }), replace: true });
      }
    },
  );

  const categoriesById = createMemo(() => categoryMap(home().categories));

  const calendar = () => home().calendar;
  const [selectedDate, setSelectedDate] = createSignal<string | null>(null);
  // Null while the picked day's month is still loading.
  const pickedDate = () => {
    const picked = selectedDate();
    return picked?.startsWith(calendar().monthKey) ? picked : null;
  };
  const pickedBills = createMemo(() =>
    calendar().bills.filter((bill) => bill.date === pickedDate()),
  );
  const manageBill = (bill: BillItem) =>
    void navigate({
      to: '/bills',
      search: { tab: bill.kind === 'installment' ? 'debts' : 'subscriptions' },
    });
  // Browsing months is not worth a history entry on Home.
  const goToMonth = (month: string | undefined) =>
    void navigate({ search: month ? { month } : {}, replace: true, resetScroll: false });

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
    <div class="flex min-w-0 flex-col gap-6">
      <FormMessage
        error={
          accountVm.editing() || accountVm.removing() || accountVm.adjusting()
            ? ''
            : accountVm.error()
        }
      />

      <div class="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
        <div class="flex min-w-0 flex-col gap-6">
          <section
            aria-labelledby="hero-balance-heading"
            class="finn-card flex min-w-0 flex-col gap-5 p-4 sm:p-5"
          >
            <div class="flex flex-col gap-1.5">
              <div class="flex items-center gap-1.5">
                <h1
                  id="hero-balance-heading"
                  class="text-sm font-medium text-(--ui-muted-foreground)"
                >
                  Total balance
                </h1>
                <HelpTooltip label="About total balance">
                  Everything in your accounts, with USD converted at the latest exchange rate. Net
                  worth takes your remaining debt off it.
                </HelpTooltip>
                <Link
                  to="/stats"
                  class="ms-auto inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                >
                  View stats
                </Link>
              </div>

              <div class="flex min-w-0 items-center gap-2">
                <p class="money min-w-0 text-[clamp(1.625rem,6vw,2rem)] leading-tight tracking-tight wrap-anywhere">
                  <Show
                    when={home().totalBalance !== null}
                    fallback={<span class="text-(--ui-muted-foreground)">Unavailable</span>}
                  >
                    <Show
                      when={!privacy.hideNumbers()}
                      fallback={<span>{privacy.money(home().totalBalance ?? 0, 'IDR')}</span>}
                    >
                      {(() => {
                        const parts = splitMoneyParts(home().totalBalance ?? 0, 'IDR');
                        return (
                          <>
                            <Show when={parts.prefix}>
                              <span class="text-(--ui-muted-foreground)">{parts.prefix}</span>
                            </Show>
                            <span>{parts.main}</span>
                            <Show when={parts.suffix}>
                              <span class="text-(--ui-muted-foreground)">{parts.suffix}</span>
                            </Show>
                          </>
                        );
                      })()}
                    </Show>
                  </Show>
                </p>
                <Toggle
                  aria-label="Hide numbers"
                  title="Hide numbers"
                  pressed={privacy.hideNumbers()}
                  onPressedChange={privacy.setHideNumbers}
                  class="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) data-pressed:bg-(--ui-muted) data-pressed:text-(--ui-foreground)"
                >
                  <Show when={privacy.hideNumbers()} fallback={<EyeIcon class="size-5" />}>
                    <EyeOffIcon class="size-5" />
                  </Show>
                </Toggle>
              </div>

              <p class="text-sm text-(--ui-muted-foreground)">
                Total net worth{' '}
                <span class="money text-(--ui-foreground)">
                  {home().netWorth === null
                    ? 'Unavailable'
                    : privacy.money(home().netWorth ?? 0, 'IDR')}
                </span>
              </p>
            </div>

            <div
              role="group"
              aria-label="Quick actions"
              class="grid grid-cols-4 gap-1 sm:max-w-md sm:gap-3"
            >
              <button
                type="button"
                onClick={() => actions.openTransaction({ kind: 'expense' })}
                class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
              >
                <span class="flex size-12 items-center justify-center rounded-full bg-(--ui-primary) text-(--ui-primary-foreground) shadow-2xs transition-transform group-active:scale-95 motion-reduce:transition-none">
                  <ArrowUpRightIcon class="size-5" />
                </span>
                <span class="text-xs font-medium text-(--ui-foreground)">Expense</span>
              </button>
              <button
                type="button"
                onClick={() => actions.openTransaction({ kind: 'income' })}
                class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
              >
                <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
                  <ArrowDownLeftIcon class="size-5" />
                </span>
                <span class="text-xs font-medium text-(--ui-foreground)">Income</span>
              </button>
              <button
                type="button"
                onClick={() => actions.openTransaction({ kind: 'transfer' })}
                class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
              >
                <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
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
                <span class="flex size-12 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 group-disabled:group-hover:bg-(--ui-background) group-disabled:group-active:scale-100 motion-reduce:transition-colors">
                  <SlidersHorizontalIcon class="size-5" />
                </span>
                <span class="text-xs font-medium text-(--ui-foreground)">Adjust</span>
              </button>
            </div>
          </section>

          <section aria-labelledby="home-accounts-strip" class="flex min-w-0 flex-col gap-3">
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
            <AccountStack
              accounts={home().accounts}
              isProtectedCash={accountVm.isProtectedCash}
              pending={accountVm.pending()}
              onSelectDetail={setDetailAccountId}
              onRecordTransaction={(account) =>
                actions.openTransaction({ kind: 'expense', accountId: account.id })
              }
              onAdjustBalance={accountVm.openAdjust}
              onImportStatement={importVm.open}
              onEditAccount={accountVm.openEdit}
              onToggleDefault={(account, kind) => void accountVm.toggleDefault(account, kind)}
              onRemoveAccount={accountVm.openRemove}
              onReorder={accountVm.reorder}
            />

            <Show when={home().archivedAccounts.length > 0}>
              <Collapsible>
                <CollapsibleTrigger class="group inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-(--ui-muted-foreground) hover:text-(--ui-foreground)">
                  <span>Archived accounts ({home().archivedAccounts.length})</span>
                  <ChevronDownIcon class="size-3.5 transition-transform duration-150 ease-(--ease-out) group-data-open:rotate-180 motion-reduce:transition-none" />
                </CollapsibleTrigger>
                <CollapsiblePanel>
                  <ul class="finn-card mt-2 flex flex-col divide-y divide-(--ui-border) overflow-hidden">
                    <For each={home().archivedAccounts}>
                      {(account) => (
                        <li class="flex flex-wrap items-center gap-3 px-3.5 py-3 sm:px-4">
                          <AccountBadge
                            preset={account.preset}
                            icon={account.icon}
                            color={account.color}
                          />
                          <div class="flex min-w-0 flex-1 flex-col">
                            <span class="truncate text-sm font-medium">{account.name}</span>
                            <span class="text-xs text-(--ui-muted-foreground)">
                              {account.currency}
                            </span>
                          </div>
                          <span class="money shrink-0 text-sm">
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
        </div>

        <div class="flex min-w-0 flex-col gap-6">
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
                          class="-mx-2 flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 text-inherit no-underline transition-colors hover:bg-(--ui-background) sm:gap-3"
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
                              <TransactionNote transaction={tx} />
                            </span>
                          </div>
                          <div class="money flex shrink-0 flex-col items-end">
                            <span
                              class={`text-sm ${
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

          <Show when={home().upcomingBills.length > 0}>
            <SectionCard title="Upcoming bills" to="/bills" id="home-upcoming">
              <ul class="-my-3 flex flex-col divide-y divide-(--ui-border) [&>li]:px-0 [&>li]:hover:bg-transparent">
                <For each={home().upcomingBills.slice(0, 4)}>
                  {(bill) => <BillRow bill={bill} onManage={() => manageBill(bill)} />}
                </For>
              </ul>
            </SectionCard>
          </Show>

          <section aria-labelledby="home-calendar" class="flex min-w-0 flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="home-calendar" class="text-base font-semibold">
                Calendar
              </h2>
              <div class="flex items-center gap-1">
                <Show when={calendar().monthKey !== home().today.slice(0, 7)}>
                  <Button
                    data-variant="ghost"
                    class="h-8 rounded-full px-3 text-xs font-medium"
                    onClick={() => goToMonth(undefined)}
                  >
                    Today
                  </Button>
                </Show>
                <Button
                  data-variant="ghost"
                  aria-label="Previous month"
                  class="size-8 rounded-full p-0"
                  onClick={() => goToMonth(calendar().prevMonthKey)}
                >
                  <ChevronLeftIcon class="size-4" />
                </Button>
                <Button
                  data-variant="ghost"
                  aria-label="Next month"
                  class="size-8 rounded-full p-0"
                  onClick={() => goToMonth(calendar().nextMonthKey)}
                >
                  <ChevronRightIcon class="size-4" />
                </Button>
              </div>
            </div>
            <BillsMonthGrid
              month={calendar().monthKey}
              today={home().today}
              bills={calendar().bills}
              selectedDate={selectedDate()}
              onSelectDate={setSelectedDate}
              onMonthChange={goToMonth}
            />
            <Show when={pickedDate()}>
              {(date) => (
                <Show
                  when={pickedBills().length > 0}
                  fallback={
                    <p class="px-1 text-sm text-(--ui-muted-foreground)">
                      No bills on {compactDate(date())}.
                    </p>
                  }
                >
                  <ul
                    aria-label={`Bills on ${compactDate(date())}`}
                    class="finn-card flex flex-col divide-y divide-(--ui-border) overflow-hidden"
                  >
                    <For each={pickedBills()}>
                      {(bill) => <BillRow bill={bill} onManage={() => manageBill(bill)} />}
                    </For>
                  </ul>
                </Show>
              )}
            </Show>
          </section>
        </div>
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
        onImportStatement={(account) => {
          setDetailAccountId(null);
          importVm.open(account);
        }}
      />

      <ActionSheet
        open={pickingAdjustAccount()}
        onOpenChange={(open) => setPickingAdjustAccount(open)}
      >
        <div class="flex flex-col gap-4 pb-2">
          <div class="flex flex-col gap-0.5 pe-12">
            <ActionSheetTitle class="text-lg font-semibold">Adjust balance</ActionSheetTitle>
            <ActionSheetDescription class="text-xs text-(--ui-muted-foreground)">
              Choose an account to reconcile its current balance.
            </ActionSheetDescription>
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
                      <span class="flex min-w-0 items-center gap-1 text-sm font-semibold">
                        <span class="truncate">{account.name}</span>
                        <ImportMark account={account} />
                      </span>
                      <span class="text-xs text-(--ui-muted-foreground)">{account.currency}</span>
                    </div>
                    <span class="money shrink-0 text-sm">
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
      <StatementImportSheet
        vm={importVm}
        accounts={home().accounts}
        categories={home().categories}
      />
    </div>
  );
}
