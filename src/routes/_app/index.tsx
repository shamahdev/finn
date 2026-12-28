import { Link, createFileRoute } from '@tanstack/solid-router';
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
import { toast } from '@ui-sdk/solid/toast';
import { Toggle } from '@ui-sdk/solid/toggle';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney, splitMoneyParts } from '../../domain/money/amounts';
import { statementImporterFor } from '../../domain/statement/statement-importers';
import { AccountDetailSheet } from '../../presentation/accounts/account-detail-sheet';
import { AccountDialogs } from '../../presentation/accounts/account-dialogs';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import { useActionSheets } from '../../presentation/actions/action-sheets-context';
import { BillRow } from '../../presentation/bills/bill-row';
import { BillsMonthGrid } from '../../presentation/bills/bills-month-grid';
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
import { FormMessage } from '../../presentation/components/form-message';
import { HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TrashIcon,
  UploadIcon,
  XIcon,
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

const copyAccountNumber = (event: MouseEvent, value: string) => {
  event.preventDefault();
  event.stopPropagation();
  void navigator.clipboard.writeText(value).then(
    () => toast.success('Account number copied'),
    () => toast.error('Could not copy account number'),
  );
};

type HomeAccount = Awaited<ReturnType<typeof getHome>>['accounts'][number];

const accountCardId = (id: string) => `account-card-${id}`;

const accountPriorityScore = (account: HomeAccount) =>
  account.isDefaultExpense ? 2 : account.isDefaultIncome ? 1 : 0;

// Cards in a stack share one colour, so a shadow above each marks its edge.
const stackedCardShadow = 'shadow-[0_-3px_10px_rgb(0_0_0/0.28)]';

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

  // Default expense sits in front by default; default income sits directly behind it.
  const [frontAccountId, setFrontAccountId] = createSignal<string | null>(null);
  const frontAccount = createMemo(() => {
    const accounts = home().accounts;
    const picked = frontAccountId();
    if (picked) {
      const match = accounts.find((account) => account.id === picked);
      if (match) {
        return match;
      }
    }
    return (
      accounts.find((account) => account.isDefaultExpense) ??
      accounts.find((account) => account.isDefaultIncome) ??
      accounts[0]
    );
  });

  const stackedBackAccounts = createMemo(() => {
    const front = frontAccount();
    const rest = home().accounts.filter((account) => account.id !== front?.id);
    // Keep default income (or default expense if not in front) closest to the front card.
    return [...rest].sort((a, b) => accountPriorityScore(a) - accountPriorityScore(b));
  });

  const bringToFront = (accountId: string) => {
    setFrontAccountId(accountId);
    // The pressed strip is gone, so focus moves to the card that replaced it.
    requestAnimationFrame(() => document.getElementById(accountCardId(accountId))?.focus());
  };

  const renderStackedStrip = (account: HomeAccount, onSelect: () => void) => {
    const theme = () => accountBrandTheme(account.preset, account.color);
    return (
      <button
        type="button"
        aria-label={`Bring ${account.name} to the front`}
        onClick={onSelect}
        style={{ 'background-color': theme().background }}
        class={`-mb-5 flex h-19 w-full items-start justify-between gap-3 rounded-2xl border-0 px-4 pt-2.5 text-start ring-1 ring-inset first:shadow-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current ${stackedCardShadow} ${
          theme().ink === 'dark' ? 'text-[#191815] ring-black/10' : 'text-white ring-white/15'
        }`}
      >
        <span class="flex min-w-0 items-center gap-2">
          <AccountBadge
            preset={account.preset}
            icon={account.icon}
            color={account.color}
            size="md"
            onCard
          />
          <span class="truncate text-sm font-semibold tracking-tight">
            {account.label ? `${account.name} · ${account.label}` : account.name}
          </span>
          <ImportMark account={account} class="opacity-75" />
        </span>
        <span class="money flex h-9 shrink-0 items-center text-sm">
          {privacy.money(account.balance, account.currency)}
        </span>
      </button>
    );
  };

  const renderAccountCard = (account: HomeAccount, stacked: boolean) => {
    const protectedCash = () => accountVm.isProtectedCash(account);
    const theme = () => accountBrandTheme(account.preset, account.color);
    const isDark = () => theme().ink === 'dark';
    const pillClass = () => (isDark() ? 'bg-black/10 text-[#191815]' : 'bg-white/18 text-white');
    const menuTriggerClass = () =>
      isDark()
        ? '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#191815]/75 hover:bg-black/10 hover:text-[#191815]'
        : '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-white/80 hover:bg-white/15 hover:text-white';
    const mutedTextClass = () => (isDark() ? 'text-[#191815]/75' : 'text-white/80');
    return (
      <article class="relative min-w-0">
        <AccountCardSurface
          preset={account.preset}
          color={account.color}
          class={`p-4 transition-shadow motion-reduce:transition-none ${stacked ? stackedCardShadow : 'hover:shadow-md'}`}
        >
          <button
            type="button"
            id={accountCardId(account.id)}
            aria-label={`View ${account.name} details`}
            onClick={() => setDetailAccountId(account.id)}
            class="absolute -inset-4 z-0 rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
          />
          <div class="pointer-events-none relative z-10 flex items-start justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2.5">
              <AccountBadge
                preset={account.preset}
                icon={account.icon}
                color={account.color}
                size="lg"
                onCard
              />
              <div class="flex min-w-0 flex-col">
                <span class="flex min-w-0 items-center gap-1 text-sm font-semibold tracking-tight">
                  <span class="truncate">{account.name}</span>
                  <ImportMark account={account} class={mutedTextClass()} />
                </span>
                <span class={`truncate text-[11px] ${mutedTextClass()}`}>
                  {account.label ?? theme().tagline}
                </span>
              </div>
            </div>
            <div class="pointer-events-auto flex shrink-0 items-center gap-1">
              <span class={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass()}`}>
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
                  <Show when={statementImporterFor(account)}>
                    <MenuItem onSelect={() => importVm.open(account)}>
                      <MenuItemIcon>
                        <UploadIcon />
                      </MenuItemIcon>
                      Import history
                    </MenuItem>
                  </Show>
                  <MenuItem onSelect={() => accountVm.openEdit(account)}>
                    <MenuItemIcon>
                      <PencilIcon />
                    </MenuItemIcon>
                    Edit account
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem onSelect={() => void accountVm.toggleDefault(account, 'expense')}>
                    <MenuItemIcon>
                      <ArrowUpRightIcon />
                    </MenuItemIcon>
                    {account.isDefaultExpense ? 'Remove default expense' : 'Set as default expense'}
                  </MenuItem>
                  <MenuItem onSelect={() => void accountVm.toggleDefault(account, 'income')}>
                    <MenuItemIcon>
                      <ArrowDownLeftIcon />
                    </MenuItemIcon>
                    {account.isDefaultIncome ? 'Remove default income' : 'Set as default income'}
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
          <div class="pointer-events-none relative z-10 flex flex-col gap-1.5">
            <span class="money truncate text-xl tracking-tight sm:text-2xl">
              {privacy.money(account.balance, account.currency)}
            </span>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Show when={account.accountNumber}>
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
  };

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
            <div class="flex min-w-0 flex-col">
              <For each={stackedBackAccounts()}>
                {(account) => renderStackedStrip(account, () => bringToFront(account.id))}
              </For>
              <Show when={frontAccount()} keyed>
                {(account) => renderAccountCard(account, home().accounts.length > 1)}
              </Show>
            </div>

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
                      {(bill) => (
                        <BillRow
                          bill={bill}
                          onManage={() =>
                            void navigate({
                              to: '/bills',
                              search: {
                                tab: bill.kind === 'installment' ? 'debts' : 'subscriptions',
                              },
                            })
                          }
                        />
                      )}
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
