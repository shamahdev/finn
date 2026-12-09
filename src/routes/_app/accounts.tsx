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
import { Radio, RadioGroup } from '@ui-sdk/solid/radio';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { For, Show, createEffect, createMemo } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPresets,
} from '../../domain/account/account-presets';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { getAccountsPage } from '../../presentation/accounts/accounts.functions';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import { AccountBadge, AccountIconGlyph } from '../../presentation/components/account-badge';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import {
  ArrowLeftRightIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TrashIcon,
  WalletCardsIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../../presentation/components/money-input';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';

type QuickCreateSearch = {
  new?: '1';
};

export const Route = createFileRoute('/_app/accounts')({
  validateSearch: (search: { new?: unknown }): QuickCreateSearch =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  head: () => ({ meta: [{ title: 'Accounts · Finn' }] }),
  loader: () => getAccountsPage(),
  component: Accounts,
});

const presetGroups = [
  { label: 'Banks', icon: 'bank' },
  { label: 'E-wallets', icon: 'phone' },
  { label: 'Cash', icon: 'cash' },
].map((group) => ({
  label: group.label,
  items: accountPresets.filter((preset) => preset.icon === group.icon),
}));

function Accounts() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createAccountsViewModel(Route.useLoaderData());

  createEffect(
    () => search().new,
    (requested) => {
      if (requested === '1') {
        vm.openAdd();
        void navigate({ search: {}, replace: true });
      }
    },
  );

  const totalsByCurrency = createMemo(() => {
    const map = new Map<Currency, number>();
    for (const account of vm.active()) {
      map.set(account.currency, (map.get(account.currency) ?? 0) + account.balance);
    }
    return [...map.entries()];
  });

  return (
    <div class="flex flex-col gap-7">
      <PageHeader
        title="Accounts"
        subtitle="Your banks, e-wallets, and cash balances in one place."
        actions={
          <Button
            data-variant="accent"
            class="h-10 w-full rounded-full px-4 sm:w-auto"
            onClick={() => vm.openAdd()}
          >
            <PlusIcon class="size-4" />
            Add account
          </Button>
        }
      />

      <FormMessage error={vm.editing() || vm.removing() || vm.adjusting() ? '' : vm.error()} />

      <Show when={vm.active().length > 0}>
        <div class="flex flex-wrap items-center gap-3">
          <For each={totalsByCurrency()}>
            {([currency, total]) => (
              <div class="flex min-w-44 flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3 shadow-2xs">
                <span class="text-xs font-medium text-(--ui-muted-foreground)">
                  Total {currency} balance
                </span>
                <span class="font-display text-xl font-bold tabular-nums">
                  {formatMoney(total, currency)}
                </span>
              </div>
            )}
          </For>
        </div>
      </Show>

      <Show
        when={vm.active().length > 0}
        fallback={
          <EmptyState
            icon={<WalletCardsIcon class="size-5" />}
            title="No Accounts yet"
            description="Add an Indonesian bank, e-wallet, cash, or USD account to start tracking your balances."
            action={
              <Button data-variant="accent" class="rounded-full" onClick={() => vm.openAdd()}>
                <PlusIcon class="size-4" />
                Add your first account
              </Button>
            }
          />
        }
      >
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <For each={vm.active()}>
            {(account) => {
              const protectedCash = () => vm.isProtectedCash(account);
              return (
                <article class="flex flex-col justify-between gap-5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs transition-colors hover:border-(--finn-forest)/30">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex min-w-0 items-center gap-3">
                      <AccountBadge
                        preset={account.preset}
                        icon={account.icon}
                        color={account.color}
                      />
                      <div class="flex min-w-0 flex-col">
                        <div class="flex items-center gap-2">
                          <h2 class="truncate text-base font-semibold">{account.name}</h2>
                          <Show when={protectedCash()}>
                            <StatusPill tone="accent">Default</StatusPill>
                          </Show>
                        </div>
                        <span class="text-xs font-medium text-(--ui-muted-foreground)">
                          {account.currency}
                        </span>
                      </div>
                    </div>
                    <Menu>
                      <MenuTrigger
                        aria-label={`Actions for ${account.name}`}
                        disabled={vm.pending()}
                        class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                      >
                        <MoreHorizontalIcon class="size-4" />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <MenuItem onSelect={() => vm.openAdjust(account)}>
                          <MenuItemIcon>
                            <SlidersHorizontalIcon />
                          </MenuItemIcon>
                          Adjust balance
                        </MenuItem>
                        <MenuItem onSelect={() => vm.openEdit(account)}>
                          <MenuItemIcon>
                            <PencilIcon />
                          </MenuItemIcon>
                          {protectedCash() ? 'Edit starting balance' : 'Edit account'}
                        </MenuItem>
                        <Show when={!protectedCash()}>
                          <MenuSeparator />
                          <MenuItem
                            class="text-(--finn-danger)"
                            onSelect={() => vm.openRemove(account)}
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

                  <div class="flex flex-col gap-0.5">
                    <span class="text-xs text-(--ui-muted-foreground)">Balance</span>
                    <p class="truncate font-display text-2xl font-bold tabular-nums">
                      {formatMoney(account.balance, account.currency)}
                    </p>
                  </div>

                  <div class="flex items-center gap-2 pt-1">
                    <Link
                      to="/transactions"
                      search={{ account: account.id }}
                      class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-(--ui-muted) px-3 text-xs font-semibold text-(--ui-foreground) no-underline transition-colors hover:bg-(--finn-accent-soft) hover:text-(--finn-forest)"
                    >
                      <ArrowLeftRightIcon class="size-3.5" />
                      Activity
                    </Link>
                    <Link
                      to="/transactions"
                      search={{ new: 'expense', account: account.id }}
                      class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-(--finn-accent-soft) px-3 text-xs font-semibold text-(--finn-forest) no-underline transition-colors hover:bg-(--finn-accent)"
                    >
                      <PlusIcon class="size-3.5" />
                      Record
                    </Link>
                  </div>
                </article>
              );
            }}
          </For>
        </div>
      </Show>

      <Show when={vm.archived().length > 0}>
        <section class="flex flex-col gap-3" aria-labelledby="archived-heading">
          <div class="flex items-center gap-2">
            <h2 id="archived-heading" class="text-base font-semibold">
              Archived accounts
            </h2>
            <StatusPill>{vm.archived().length}</StatusPill>
          </div>
          <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={vm.archived()}>
              {(account) => (
                <li class="flex flex-wrap items-center gap-3 px-4 py-3">
                  <AccountBadge preset={account.preset} icon={account.icon} color={account.color} />
                  <div class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate text-sm font-semibold">{account.name}</span>
                    <span class="text-xs text-(--ui-muted-foreground)">{account.currency}</span>
                  </div>
                  <span class="shrink-0 text-sm font-semibold tabular-nums">
                    {formatMoney(account.balance, account.currency)}
                  </span>
                  <Button
                    class="h-8 rounded-full px-3 text-xs"
                    disabled={vm.pending()}
                    onClick={() => vm.restore(account)}
                  >
                    <RotateCcwIcon class="size-3.5" />
                    Restore
                  </Button>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>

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
            <DialogTitle>{vm.editedAccount() ? 'Edit account' : 'Add account'}</DialogTitle>
            <Show
              when={(() => {
                const edited = vm.editedAccount();
                return edited ? vm.isProtectedCash(edited) : false;
              })()}
              fallback={
                <>
                  <SegmentedControl
                    aria-label="Account type"
                    value={vm.lookMode()}
                    onValueChange={(mode) => mode && vm.setLookMode(mode)}
                  >
                    <SegmentedControlIndicator />
                    <SegmentedControlItem value="preset">Bank or e-wallet</SegmentedControlItem>
                    <SegmentedControlItem value="custom">Custom</SegmentedControlItem>
                  </SegmentedControl>

                  <Show
                    when={vm.lookMode() === 'preset'}
                    fallback={
                      <>
                        <Field name="name">
                          <FieldLabel>Name</FieldLabel>
                          <Input
                            required
                            maxlength={50}
                            placeholder="e.g. Emergency Fund"
                            defaultValue={
                              vm.editedAccount()?.preset ? '' : vm.editedAccount()?.name
                            }
                          />
                          <FieldError match="valueMissing">Enter a name.</FieldError>
                        </Field>
                        <Field>
                          <FieldLabel>Icon</FieldLabel>
                          <RadioGroup
                            name="icon"
                            required
                            defaultValue={vm.editedAccount()?.icon ?? 'wallet'}
                            class="flex-row flex-wrap gap-2"
                          >
                            <For each={accountIcons}>
                              {(icon) => (
                                <Radio
                                  value={icon}
                                  aria-label={accountIconLabels[icon]}
                                  class="size-10 rounded-xl text-(--ui-foreground) data-checked:bg-(--finn-forest) data-checked:text-white"
                                >
                                  <AccountIconGlyph icon={icon} />
                                </Radio>
                              )}
                            </For>
                          </RadioGroup>
                        </Field>
                        <Field>
                          <FieldLabel>Color</FieldLabel>
                          <RadioGroup
                            name="color"
                            required
                            defaultValue={
                              accountColors.find((c) => c === vm.editedAccount()?.color) ??
                              accountColors[0]
                            }
                            class="flex-row flex-wrap gap-2"
                          >
                            <For each={accountColors}>
                              {(color) => (
                                <Radio
                                  value={color}
                                  aria-label={accountColorNames[color]}
                                  class="size-8 rounded-full border-0 outline-offset-2 data-checked:outline-2 data-checked:outline-(--finn-forest)"
                                  style={{ 'background-color': color }}
                                />
                              )}
                            </For>
                          </RadioGroup>
                        </Field>
                      </>
                    }
                  >
                    <Field>
                      <FieldLabel>Institution</FieldLabel>
                      <Select
                        name="preset"
                        required
                        placeholder="Choose bank, e-wallet or cash"
                        defaultValue={vm.editedAccount()?.preset ?? undefined}
                      >
                        <SelectTrigger aria-label="Bank, e-wallet or cash" class="w-full">
                          <SelectValueIcon />
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <For each={presetGroups}>
                            {(group) => (
                              <SelectGroup>
                                <SelectGroupLabel>{group.label}</SelectGroupLabel>
                                <For each={group.items}>
                                  {(preset) => (
                                    <SelectItem value={preset.id}>
                                      <SelectItemIcon>
                                        <AccountBadge
                                          size="sm"
                                          preset={preset.id}
                                          icon={preset.icon}
                                          color={preset.color}
                                        />
                                      </SelectItemIcon>
                                      {preset.name}
                                    </SelectItem>
                                  )}
                                </For>
                              </SelectGroup>
                            )}
                          </For>
                        </SelectContent>
                      </Select>
                    </Field>
                  </Show>
                </>
              }
            >
              <div class="flex items-center gap-3 rounded-2xl bg-(--ui-background) p-3.5">
                <AccountBadge preset="cash" icon="cash" color="#059669" />
                <div class="flex flex-col">
                  <span class="text-sm font-semibold">Cash</span>
                  <span class="text-xs text-(--ui-muted-foreground)">
                    Cash stays available so you can always record Transactions.
                  </span>
                </div>
              </div>
            </Show>

            <CurrencyMoneyInput
              name="startingBalance"
              label="Starting balance"
              currency={vm.currency()}
              onCurrencyChange={(currency) => vm.setCurrency(currency)}
              currencyDisabled={vm.editedAccount() !== null}
              defaultMinorUnits={vm.editedAccount()?.startingBalance ?? 0}
            />

            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2 pt-1">
              <DialogClose class="rounded-full">Cancel</DialogClose>
              <Button
                type="submit"
                data-variant="accent"
                class="rounded-full px-5"
                disabled={vm.pending()}
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.adjusting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeAdjust();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <Show when={vm.adjusting()} keyed>
            {(account) => (
              <form
                class="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void vm.adjust(event.currentTarget);
                }}
              >
                <DialogTitle>Adjust {account.name}</DialogTitle>
                <Field>
                  <FieldLabelWithHelp
                    label="Balance now"
                    help="Records the difference as an Adjustment, left out of Period totals."
                  />
                  <MoneyInput
                    name="balance"
                    required
                    currency={account.currency}
                    defaultMinorUnits={account.balance}
                  />
                </Field>
                <DateField name="date" label="Date" required defaultValue={vm.today()} />
                <Field name="note">
                  <FieldLabel>Note</FieldLabel>
                  <Input maxlength={200} placeholder="Optional note" />
                </Field>
                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2 pt-1">
                  <DialogClose class="rounded-full">Cancel</DialogClose>
                  <Button
                    type="submit"
                    data-variant="accent"
                    class="rounded-full px-5"
                    disabled={vm.pending()}
                  >
                    Save
                  </Button>
                </div>
              </form>
            )}
          </Show>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={vm.removing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeRemove();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Remove {vm.removing()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Keep its Transactions to archive the Account: it leaves the pickers and keeps its
              history. Delete its Transactions to remove it for good. Transfers with other Accounts
              then stay on those Accounts as Expenses or Incomes.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex flex-wrap justify-end gap-2">
              <AlertDialogClose class="rounded-full">Cancel</AlertDialogClose>
              <Button
                class="rounded-full px-4"
                disabled={vm.pending()}
                onClick={() => vm.remove(false)}
              >
                Archive
              </Button>
              <Button
                data-variant="destructive"
                class="rounded-full px-4"
                disabled={vm.pending()}
                onClick={() => vm.remove(true)}
              >
                Delete with Transactions
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
