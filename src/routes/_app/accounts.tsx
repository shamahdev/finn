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
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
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
import { For, Show, createEffect } from 'solid-js';
import type { ParentProps } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPresets,
} from '../../domain/account/account-presets';
import { formatMoney } from '../../domain/money/amounts';
import { getAccountsPage } from '../../presentation/accounts/accounts.functions';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import type { AccountView } from '../../presentation/accounts/accounts.view-model';
import { AccountBadge, AccountIconGlyph } from '../../presentation/components/account-badge';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import {
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../../presentation/components/money-input';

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

function AccountRow(props: ParentProps<{ account: AccountView }>) {
  return (
    <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
      <AccountBadge
        preset={props.account.preset}
        icon={props.account.icon}
        color={props.account.color}
      />
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate">{props.account.name}</span>
        <span class="text-xs text-(--ui-muted-foreground)">{props.account.currency}</span>
      </span>
      <span class="shrink-0 font-medium tabular-nums">
        {formatMoney(props.account.balance, props.account.currency)}
      </span>
      <div class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
        {props.children}
      </div>
    </li>
  );
}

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

  return (
    <div class="flex flex-col gap-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-2xl font-semibold">Accounts</h1>
        <Button data-variant="solid" onClick={() => vm.openAdd()}>
          <PlusIcon />
          Add account
        </Button>
      </div>
      <FormMessage error={vm.editing() || vm.removing() || vm.adjusting() ? '' : vm.error()} />

      <Show
        when={vm.active().length > 0}
        fallback={<p>No Accounts yet. Add a bank, an e-wallet or cash to start.</p>}
      >
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={vm.active()}>
            {(account) => (
              <AccountRow account={account}>
                <Button disabled={vm.pending()} onClick={() => vm.openAdjust(account)}>
                  <SlidersHorizontalIcon />
                  Adjust balance
                </Button>
                <Button disabled={vm.pending()} onClick={() => vm.openEdit(account)}>
                  <PencilIcon />
                  Edit
                </Button>
                <Button disabled={vm.pending()} onClick={() => vm.openRemove(account)}>
                  <TrashIcon />
                  Remove
                </Button>
              </AccountRow>
            )}
          </For>
        </ul>
      </Show>

      <Show when={vm.archived().length > 0}>
        <section class="flex flex-col gap-3" aria-labelledby="archived-heading">
          <h2 id="archived-heading" class="text-lg font-semibold">
            Archived accounts
          </h2>
          <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={vm.archived()}>
              {(account) => (
                <AccountRow account={account}>
                  <Button disabled={vm.pending()} onClick={() => vm.restore(account)}>
                    <RotateCcwIcon />
                    Restore
                  </Button>
                </AccountRow>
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
                      defaultValue={vm.editedAccount()?.preset ? '' : vm.editedAccount()?.name}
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
                            class="size-10 rounded-md text-(--ui-foreground) data-checked:bg-(--ui-primary) data-checked:text-(--ui-primary-foreground)"
                          >
                            <AccountIconGlyph icon={icon} />
                          </Radio>
                        )}
                      </For>
                    </RadioGroup>
                  </Field>
                  <Field>
                    <FieldLabel>Colour</FieldLabel>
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
                            class="size-8 border-0 outline-offset-2 data-checked:outline-2 data-checked:outline-(--ui-foreground)"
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
                <Select
                  name="preset"
                  aria-label="Bank, e-wallet or cash"
                  required
                  placeholder="Choose bank, e-wallet or cash"
                  defaultValue={vm.editedAccount()?.preset ?? undefined}
                >
                  <SelectTrigger class="w-full">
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

            <CurrencyMoneyInput
              name="startingBalance"
              label="Starting balance"
              currency={vm.currency()}
              onCurrencyChange={(currency) => vm.setCurrency(currency)}
              currencyDisabled={vm.editedAccount() !== null}
              defaultMinorUnits={vm.editedAccount()?.startingBalance ?? 0}
            />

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
                  <Input maxlength={200} />
                </Field>
                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2">
                  <DialogClose>Cancel</DialogClose>
                  <Button type="submit" data-variant="solid" disabled={vm.pending()}>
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
              <AlertDialogClose>Cancel</AlertDialogClose>
              <Button disabled={vm.pending()} onClick={() => vm.remove(false)}>
                Archive
              </Button>
              <Button
                data-variant="destructive"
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
