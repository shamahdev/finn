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
import { For, Show } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPresets,
} from '../../domain/account/account-presets';
import { AccountBadge, AccountIconGlyph } from '../components/account-badge';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import { CurrencyMoneyInput, MoneyInput } from '../components/money-input';
import type { createAccountsViewModel } from './accounts.view-model';

const presetGroups = [
  { label: 'Banks', icon: 'bank' },
  { label: 'E-wallets', icon: 'phone' },
  { label: 'Cash', icon: 'cash' },
].map((group) => ({
  label: group.label,
  items: accountPresets.filter((preset) => preset.icon === group.icon),
}));

export function AccountDialogs(props: { vm: ReturnType<typeof createAccountsViewModel> }) {
  const vm = () => props.vm;

  return (
    <>
      <Dialog
        open={vm().editing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm().closeEdit();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm().save(event.currentTarget);
            }}
          >
            <DialogTitle>{vm().editedAccount() ? 'Edit account' : 'Add account'}</DialogTitle>
            <Show
              when={(() => {
                const edited = vm().editedAccount();
                return edited ? vm().isProtectedCash(edited) : false;
              })()}
              fallback={
                <>
                  <SegmentedControl
                    aria-label="Account type"
                    value={vm().lookMode()}
                    onValueChange={(mode) => mode && vm().setLookMode(mode)}
                  >
                    <SegmentedControlIndicator />
                    <SegmentedControlItem value="preset">Bank or e-wallet</SegmentedControlItem>
                    <SegmentedControlItem value="custom">Custom</SegmentedControlItem>
                  </SegmentedControl>

                  <Show
                    when={vm().lookMode() === 'preset'}
                    fallback={
                      <>
                        <Field name="name">
                          <FieldLabel>Name</FieldLabel>
                          <Input
                            required
                            maxlength={50}
                            placeholder="e.g. Emergency Fund"
                            defaultValue={
                              vm().editedAccount()?.preset ? '' : vm().editedAccount()?.name
                            }
                          />
                          <FieldError match="valueMissing">Enter a name.</FieldError>
                        </Field>
                        <Field>
                          <FieldLabel>Icon</FieldLabel>
                          <RadioGroup
                            name="icon"
                            required
                            defaultValue={vm().editedAccount()?.icon ?? 'wallet'}
                            class="flex-row flex-wrap gap-2"
                          >
                            <For each={accountIcons}>
                              {(icon) => (
                                <Radio
                                  value={icon}
                                  aria-label={accountIconLabels[icon]}
                                  class="size-10 rounded-xl text-(--ui-foreground) data-checked:bg-(--ui-primary) data-checked:text-(--ui-primary-foreground)"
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
                              accountColors.find((c) => c === vm().editedAccount()?.color) ??
                              accountColors[0]
                            }
                            class="flex-row flex-wrap gap-2"
                          >
                            <For each={accountColors}>
                              {(color) => (
                                <Radio
                                  value={color}
                                  aria-label={accountColorNames[color]}
                                  class="size-8 rounded-full border-0 outline-offset-2 data-checked:outline-2 data-checked:outline-(--ui-foreground)"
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
                        defaultValue={vm().editedAccount()?.preset ?? undefined}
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
              <div class="flex items-center gap-3 rounded-xl bg-(--ui-background) p-3.5">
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
              currency={vm().currency()}
              onCurrencyChange={(currency) => vm().setCurrency(currency)}
              currencyDisabled={vm().editedAccount() !== null}
              defaultMinorUnits={vm().editedAccount()?.startingBalance ?? 0}
            />

            <FormMessage error={vm().error()} />
            <div class="flex justify-end gap-2 pt-1">
              <DialogClose class="h-9 rounded-full px-4">Cancel</DialogClose>
              <Button
                type="submit"
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={vm().pending()}
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm().adjusting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm().closeAdjust();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <Show when={vm().adjusting()} keyed>
            {(account) => (
              <form
                class="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void vm().adjust(event.currentTarget);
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
                <DateField name="date" label="Date" required defaultValue={vm().today()} />
                <Field name="note">
                  <FieldLabel>Note</FieldLabel>
                  <Input maxlength={200} placeholder="Optional note" />
                </Field>
                <FormMessage error={vm().error()} />
                <div class="flex justify-end gap-2 pt-1">
                  <DialogClose class="h-9 rounded-full px-4">Cancel</DialogClose>
                  <Button
                    type="submit"
                    data-variant="solid"
                    class="h-9 rounded-full px-4"
                    disabled={vm().pending()}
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
        open={vm().removing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm().closeRemove();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Remove {vm().removing()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Keep its Transactions to archive the Account: it leaves the pickers and keeps its
              history. Delete its Transactions to remove it for good. Transfers with other Accounts
              then stay on those Accounts as Expenses or Incomes.
            </AlertDialogDescription>
            <FormMessage error={vm().error()} />
            <div class="flex flex-wrap justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                class="h-9 rounded-full px-4"
                disabled={vm().pending()}
                onClick={() => vm().remove(false)}
              >
                Archive
              </Button>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={vm().pending()}
                onClick={() => vm().remove(true)}
              >
                Delete with Transactions
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
