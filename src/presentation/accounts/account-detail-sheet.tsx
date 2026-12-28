import { Link } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Separator } from '@ui-sdk/solid/separator';
import { toast } from '@ui-sdk/solid/toast';
import { For, Show, createEffect, createSignal, onCleanup } from 'solid-js';

import type { Category } from '../../domain/category/category';
import { categoryDisplayName } from '../../domain/category/category-tree';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { statementImporterFor } from '../../domain/statement/statement-importers';
import { AccountBadge } from '../components/account-badge';
import { AccountCardSurface, accountBrandTheme } from '../components/account-card-theme';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  UploadIcon,
  XIcon,
} from '../components/icons';
import { ImportMark } from '../components/import-mark';
import { usePrivacy } from '../components/privacy-context';
import { TransactionNote } from '../components/transaction-note';
import type { AccountView } from './accounts.view-model';

export type AccountDetailTransaction =
  | {
      readonly id: string;
      readonly kind: 'expense' | 'income';
      readonly accountId: string;
      readonly categoryId: string;
      readonly generated: boolean;
      readonly amount: number;
      readonly date: string;
      readonly note: string;
      readonly accountName: string;
      readonly currency: Currency;
      readonly toAccountName: string | null;
      readonly toCurrency: Currency | null;
    }
  | {
      readonly id: string;
      readonly kind: 'transfer';
      readonly accountId: string;
      readonly toAccountId: string;
      readonly amount: number;
      readonly toAmount: number;
      readonly date: string;
      readonly note: string;
      readonly accountName: string;
      readonly currency: Currency;
      readonly toAccountName: string | null;
      readonly toCurrency: Currency | null;
    }
  | {
      readonly id: string;
      readonly kind: 'adjustment';
      readonly accountId: string;
      readonly amount: number;
      readonly date: string;
      readonly note: string;
      readonly accountName: string;
      readonly currency: Currency;
      readonly toAccountName: string | null;
      readonly toCurrency: Currency | null;
    };

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

export function AccountDetailSheet(props: {
  account: AccountView | null;
  onOpenChange: (open: boolean) => void;
  transactions: ReadonlyArray<AccountDetailTransaction>;
  categoriesById: ReadonlyMap<string, Category>;
  isProtectedCash: boolean;
  onRecordTransaction: (account: AccountView, kind: 'expense' | 'income' | 'transfer') => void;
  onAdjustBalance: (account: AccountView) => void;
  onEditAccount: (account: AccountView) => void;
  onImportStatement: (account: AccountView) => void;
}) {
  const privacy = usePrivacy();
  const [copied, setCopied] = createSignal(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const clearCopyState = () => {
    if (copyTimer) {
      clearTimeout(copyTimer);
      copyTimer = undefined;
    }
    setCopied(false);
  };

  createEffect(
    () => props.account?.id,
    () => {
      clearCopyState();
    },
  );
  onCleanup(clearCopyState);

  const copyNumber = (value: string) => {
    void navigator.clipboard.writeText(value).then(
      () => {
        clearCopyState();
        setCopied(true);
        toast.success('Account number copied');
        copyTimer = setTimeout(() => setCopied(false), 2000);
      },
      () => toast.error('Could not copy account number'),
    );
  };

  const describeForAccount = (tx: AccountDetailTransaction, accountId: string) => {
    switch (tx.kind) {
      case 'transfer':
        return tx.toAccountId === accountId
          ? `Transfer from ${tx.accountName}`
          : `Transfer to ${tx.toAccountName ?? 'Deleted Account'}`;
      case 'adjustment':
        return 'Balance adjustment';
      case 'expense':
      case 'income': {
        const category = props.categoriesById.get(tx.categoryId);
        return category ? categoryDisplayName(category, props.categoriesById) : 'Deleted Category';
      }
    }
  };

  return (
    <ActionSheet open={props.account !== null} onOpenChange={props.onOpenChange}>
      <Show when={props.account}>
        {(account) => {
          const theme = () => accountBrandTheme(account().preset, account().color);
          const isDark = () => theme().ink === 'dark';
          const pillClass = () =>
            isDark() ? 'bg-black/10 text-[#191815]' : 'bg-white/18 text-white';
          const mutedTextClass = () => (isDark() ? 'text-[#191815]/75' : 'text-white/80');

          return (
            <div class="flex flex-col gap-5 pb-2">
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 flex-col gap-0.5">
                  <ActionSheetTitle class="truncate text-lg font-semibold">
                    {account().name}
                  </ActionSheetTitle>
                  <ActionSheetDescription class="truncate text-xs text-(--ui-muted-foreground)">
                    {account().label ?? theme().tagline} · {account().currency}
                  </ActionSheetDescription>
                </div>
                <ActionSheetClose
                  aria-label="Close account details"
                  class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-(--ui-muted) p-0 text-(--ui-muted-foreground) hover:text-(--ui-foreground)"
                >
                  <XIcon class="size-4" />
                </ActionSheetClose>
              </div>

              <AccountCardSurface
                preset={account().preset}
                color={account().color}
                class="mx-auto max-w-sm p-5"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="flex min-w-0 items-center gap-2.5">
                    <AccountBadge
                      preset={account().preset}
                      icon={account().icon}
                      color={account().color}
                      size="lg"
                      onCard
                    />
                    <div class="flex min-w-0 flex-col">
                      <span class="flex items-center gap-1.5 truncate text-sm font-semibold tracking-tight">
                        <span class="truncate">{account().name}</span>
                        <ImportMark account={account()} class={mutedTextClass()} />
                        <Show when={props.isProtectedCash}>
                          <span
                            class={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                          >
                            Default
                          </span>
                        </Show>
                      </span>
                      <span class={`truncate text-[11px] ${mutedTextClass()}`}>
                        {account().label ?? theme().tagline}
                      </span>
                    </div>
                  </div>
                  <div class="flex shrink-0 items-center gap-1.5">
                    <span
                      class={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass()}`}
                    >
                      {account().currency}
                    </span>
                  </div>
                </div>

                <div class="flex flex-col gap-2">
                  <span class="money truncate text-2xl tracking-tight sm:text-3xl">
                    {privacy.money(account().balance, account().currency)}
                  </span>
                  <Show when={account().isDefaultExpense || account().isDefaultIncome}>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <Show when={account().isDefaultExpense}>
                        <span
                          class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                        >
                          Default expense
                        </span>
                      </Show>
                      <Show when={account().isDefaultIncome}>
                        <span
                          class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                        >
                          Default income
                        </span>
                      </Show>
                    </div>
                  </Show>
                </div>
              </AccountCardSurface>

              <div class="finn-inset flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div class="flex min-w-0 flex-col">
                  <span class="text-[11px] font-medium text-(--ui-muted-foreground)">
                    Account number
                  </span>
                  <Show
                    when={account().accountNumber}
                    fallback={
                      <span class="text-sm text-(--ui-muted-foreground)">Not added yet</span>
                    }
                  >
                    {(num) => (
                      <span class="truncate font-mono text-sm font-medium tracking-wider tabular-nums">
                        {privacy.hideNumbers() ? privacy.accountNumber(num()) : num()}
                      </span>
                    )}
                  </Show>
                </div>
                <Show
                  when={account().accountNumber}
                  fallback={
                    <Button
                      data-variant="ghost"
                      class="h-8 shrink-0 rounded-full px-3 text-xs font-medium"
                      onClick={() => props.onEditAccount(account())}
                    >
                      Add
                    </Button>
                  }
                >
                  {(num) => (
                    <Button
                      class="h-8 min-w-21 shrink-0 justify-center rounded-full px-3 text-xs font-medium"
                      aria-label={`Copy ${account().name} account number`}
                      onClick={() => copyNumber(num())}
                    >
                      <Show when={copied()} fallback={<CopyIcon class="size-3.5" />}>
                        <CheckIcon class="size-3.5 text-(--finn-positive)" />
                      </Show>
                      <span>{copied() ? 'Copied' : 'Copy'}</span>
                    </Button>
                  )}
                </Show>
              </div>

              <div class="grid auto-cols-fr grid-flow-col gap-1 sm:gap-2">
                <button
                  type="button"
                  onClick={() => props.onRecordTransaction(account(), 'expense')}
                  class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                >
                  <span class="flex size-11 items-center justify-center rounded-full bg-(--ui-primary) text-(--ui-primary-foreground) shadow-2xs transition-transform group-active:scale-95 motion-reduce:transition-none">
                    <PlusIcon class="size-4.5" />
                  </span>
                  <span class="text-xs font-medium text-(--ui-foreground)">Record</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onRecordTransaction(account(), 'transfer')}
                  class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                >
                  <span class="flex size-11 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
                    <ArrowLeftRightIcon class="size-4.5" />
                  </span>
                  <span class="text-xs font-medium text-(--ui-foreground)">Transfer</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onAdjustBalance(account())}
                  class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                >
                  <span class="flex size-11 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
                    <SlidersHorizontalIcon class="size-4.5" />
                  </span>
                  <span class="text-xs font-medium text-(--ui-foreground)">Adjust</span>
                </button>
                <Show when={statementImporterFor(account())}>
                  <button
                    type="button"
                    onClick={() => props.onImportStatement(account())}
                    class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                  >
                    <span class="flex size-11 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
                      <UploadIcon class="size-4.5" />
                    </span>
                    <span class="text-xs font-medium text-(--ui-foreground)">Import</span>
                  </button>
                </Show>
                <button
                  type="button"
                  onClick={() => props.onEditAccount(account())}
                  class="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                >
                  <span class="flex size-11 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-background) text-(--ui-foreground) transition-[transform,background-color] duration-150 ease-(--ease-out) group-hover:bg-(--ui-muted) group-active:scale-95 motion-reduce:transition-colors">
                    <PencilIcon class="size-4.5" />
                  </span>
                  <span class="text-xs font-medium text-(--ui-foreground)">Edit</span>
                </button>
              </div>

              <Separator />

              <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-sm font-semibold">Recent activity</h3>
                  <Link
                    to="/transactions"
                    search={{ account: account().id }}
                    onClick={() => props.onOpenChange(false)}
                    class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                  >
                    See all
                  </Link>
                </div>

                <Show
                  when={props.transactions.length > 0}
                  fallback={
                    <div class="finn-inset flex flex-col items-center gap-2 px-4 py-6 text-center">
                      <p class="text-sm text-(--ui-muted-foreground)">
                        No recent transactions on this account.
                      </p>
                      <Button
                        class="h-8 rounded-full px-3.5 text-xs"
                        onClick={() => props.onRecordTransaction(account(), 'expense')}
                      >
                        <PlusIcon class="size-3.5" />
                        Record transaction
                      </Button>
                    </div>
                  }
                >
                  <ul class="flex flex-col divide-y divide-(--ui-border)">
                    <For each={props.transactions}>
                      {(tx) => {
                        const isIncomingTransfer = () =>
                          tx.kind === 'transfer' && tx.toAccountId === account().id;
                        const isPositive = () =>
                          tx.kind === 'income' ||
                          isIncomingTransfer() ||
                          (tx.kind === 'adjustment' && tx.amount > 0);
                        const signedAmount = () => {
                          if (tx.kind === 'transfer' && tx.toAccountId === account().id) {
                            return privacy.mask(
                              `+${formatMoney(tx.toAmount, tx.toCurrency ?? account().currency)}`,
                            );
                          }
                          const sign = tx.kind === 'expense' || tx.kind === 'transfer' ? -1 : 1;
                          return privacy.mask(
                            `${isPositive() ? '+' : ''}${formatMoney(sign * tx.amount, tx.currency)}`,
                          );
                        };
                        return (
                          <li class="py-1 first:pt-0 last:pb-0">
                            <Link
                              to="/transactions"
                              search={{ account: account().id }}
                              onClick={() => props.onOpenChange(false)}
                              class="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 text-inherit no-underline transition-colors hover:bg-(--ui-background)"
                            >
                              <span
                                aria-hidden="true"
                                class={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                                  tx.kind === 'income' || isIncomingTransfer()
                                    ? 'bg-(--finn-positive-bg) text-(--finn-positive)'
                                    : tx.kind === 'transfer'
                                      ? 'bg-(--ui-muted) text-(--ui-foreground)'
                                      : tx.kind === 'adjustment'
                                        ? 'bg-(--ui-muted) text-(--ui-muted-foreground)'
                                        : 'bg-(--ui-background) text-(--ui-foreground) ring-1 ring-(--ui-border)'
                                }`}
                              >
                                <Show
                                  when={tx.kind === 'income' || isIncomingTransfer()}
                                  fallback={
                                    <Show
                                      when={tx.kind === 'transfer'}
                                      fallback={
                                        <Show
                                          when={tx.kind === 'adjustment'}
                                          fallback={<ArrowUpRightIcon class="size-3.5" />}
                                        >
                                          <SlidersHorizontalIcon class="size-3.5" />
                                        </Show>
                                      }
                                    >
                                      <ArrowLeftRightIcon class="size-3.5" />
                                    </Show>
                                  }
                                >
                                  <ArrowDownLeftIcon class="size-3.5" />
                                </Show>
                              </span>
                              <div class="flex min-w-0 flex-1 flex-col">
                                <span class="truncate text-sm font-medium">
                                  {describeForAccount(tx, account().id)}
                                </span>
                                <span class="truncate text-xs text-(--ui-muted-foreground)">
                                  {compactDate(tx.date)}
                                  <TransactionNote transaction={tx} />
                                </span>
                              </div>
                              <span
                                class={`money shrink-0 text-sm ${
                                  isPositive() ? 'text-(--finn-positive)' : 'text-(--ui-foreground)'
                                }`}
                              >
                                {signedAmount()}
                              </span>
                            </Link>
                          </li>
                        );
                      }}
                    </For>
                  </ul>
                </Show>
              </div>
            </div>
          );
        }}
      </Show>
    </ActionSheet>
  );
}
