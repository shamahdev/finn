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
import { For, Show } from 'solid-js';
import type { ParentProps } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPresets,
} from '../../domain/account/account-presets';
import { currencies, formatMoney } from '../../domain/money/amounts';
import { getAccountsPage } from '../../presentation/accounts/accounts.functions';
import { createAccountsViewModel } from '../../presentation/accounts/accounts.view-model';
import type { AccountView } from '../../presentation/accounts/accounts.view-model';
import { AccountBadge, AccountIconGlyph } from '../../presentation/components/account-badge';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import {
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { MoneyInput } from '../../presentation/components/money-input';

export const Route = createFileRoute('/_app/accounts')({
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
    <li class="flex flex-wrap items-center gap-3 px-3 py-2">
      <AccountBadge
        preset={props.account.preset}
        icon={props.account.icon}
        color={props.account.color}
      />
      <span class="flex flex-1 flex-col">
        <span>{props.account.name}</span>
        <span class="text-xs text-(--ui-muted-foreground)">{props.account.currency}</span>
      </span>
      <span class="font-medium tabular-nums">
        {formatMoney(props.account.balance, props.account.currency)}
      </span>
      {props.children}
    </li>
  );
}

function Accounts() {
  const vm = createAccountsViewModel(Route.useLoaderData());

  return (
    <div class="flex flex-col gap-8">
      <div class="flex items-center justify-between">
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
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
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
          <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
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
                  <SelectTrigger>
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

            <Field>
              <FieldLabel>Currency</FieldLabel>
              <Select
                value={vm.currency()}
                onValueChange={(currency) => currency && vm.setCurrency(currency)}
                disabled={vm.editedAccount() !== null}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <For each={currencies}>
                    {(currency) => <SelectItem value={currency}>{currency}</SelectItem>}
                  </For>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>Starting balance</FieldLabel>
              <Show when={vm.currency()} keyed>
                {(currency) => (
                  <MoneyInput
                    name="startingBalance"
                    currency={currency}
                    defaultMinorUnits={vm.editedAccount()?.startingBalance ?? 0}
                  />
                )}
              </Show>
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
                <Field name="date">
                  <FieldLabel>Date</FieldLabel>
                  <Input type="date" required defaultValue={vm.today()} />
                </Field>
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

      <Dialog
        open={vm.removing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeRemove();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <div class="flex flex-col gap-4">
            <DialogTitle>Remove {vm.removing()?.name}?</DialogTitle>
            <DialogDescription>
              Keep its Transactions to archive the Account: it leaves the pickers and keeps its
              history. Delete its Transactions to remove it for good. Transfers with other Accounts
              then stay on those Accounts as Expenses or Incomes.
            </DialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex flex-wrap justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button disabled={vm.pending()} onClick={() => vm.remove(false)}>
                Archive
              </Button>
              <Button data-variant="solid" disabled={vm.pending()} onClick={() => vm.remove(true)}>
                Delete with Transactions
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
