import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import { Radio, RadioGroup } from '@ui-sdk/solid/radio';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show, createMemo } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPreset,
  accountPresets,
  isAccountColor,
  isAccountIcon,
} from '../../domain/account/account-presets';
import type { AccountPresetId } from '../../domain/account/account-presets';
import { formatMoney } from '../../domain/money/amounts';
import { AccountBadge, AccountIconGlyph } from '../components/account-badge';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import { CurrencyMoneyInput, MoneyInput } from '../components/money-input';
import { TemplateCombobox } from '../components/template-combobox';
import type { TemplateGroup } from '../components/template-combobox';
import type { createAccountsViewModel } from './accounts.view-model';

const presetGroupMeta = [
  { label: 'Banks', icon: 'bank', keywords: ['bank', 'banking'] },
  { label: 'E-wallets', icon: 'phone', keywords: ['e-wallet', 'ewallet', 'wallet'] },
  { label: 'Cash', icon: 'cash', keywords: ['cash', 'tunai'] },
] as const;

const presetTemplateGroups: ReadonlyArray<TemplateGroup<AccountPresetId>> = presetGroupMeta.map(
  (group) => ({
    label: group.label,
    items: accountPresets
      .filter((preset) => preset.icon === group.icon)
      .map((preset) => ({
        value: preset.id,
        label: preset.name,
        keywords: group.keywords,
        renderIcon: () => (
          <AccountBadge size="md" preset={preset.id} icon={preset.icon} color={preset.color} />
        ),
        renderSmallIcon: () => (
          <AccountBadge size="sm" preset={preset.id} icon={preset.icon} color={preset.color} />
        ),
      })),
  }),
);

const presetCategoryLabel = (icon: string) =>
  icon === 'bank' ? 'Bank' : icon === 'phone' ? 'E-wallet' : 'Cash';

export function AccountDialogs(props: { vm: ReturnType<typeof createAccountsViewModel> }) {
  const vm = () => props.vm;

  const preview = createMemo(() => {
    if (vm().lookMode() === 'preset') {
      const id = vm().selectedPreset();
      if (!id) {
        return null;
      }
      const preset = accountPreset(id);
      return {
        preset: id,
        name: preset.name,
        subtitle: presetCategoryLabel(preset.icon),
        icon: preset.icon,
        color: preset.color,
      };
    }
    return {
      preset: null,
      name: vm().customName().trim() || 'Custom account',
      subtitle: 'Custom account',
      icon: vm().customIcon(),
      color: vm().customColor(),
    };
  });

  return (
    <>
      <ActionSheet
        open={vm().editing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm().closeEdit();
          }
        }}
      >
        <Show when={vm().editing()} keyed>
          {(_editing) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void vm().save(event.currentTarget);
              }}
            >
              <ActionSheetTitle>
                {vm().editedAccount() ? 'Edit account' : 'Add account'}
              </ActionSheetTitle>
              <Show
                when={(() => {
                  const edited = vm().editedAccount();
                  return edited ? vm().isProtectedCash(edited) : false;
                })()}
                fallback={
                  <>
                    <div class="flex items-center justify-between gap-3 rounded-xl border border-(--ui-border) bg-(--ui-background) px-3.5 py-3">
                      <div class="flex min-w-0 items-center gap-3">
                        <Show
                          when={preview()}
                          fallback={
                            <span
                              aria-hidden="true"
                              class="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed border-(--ui-input) bg-(--ui-surface) text-(--ui-muted-foreground)"
                            >
                              <AccountIconGlyph icon="bank" class="size-4" />
                            </span>
                          }
                        >
                          {(item) => (
                            <AccountBadge
                              preset={item().preset}
                              icon={item().icon}
                              color={item().color}
                            />
                          )}
                        </Show>
                        <div class="flex min-w-0 flex-col">
                          <span
                            class={`truncate text-sm font-semibold ${
                              preview() &&
                              (vm().lookMode() === 'preset' || vm().customName().trim().length > 0)
                                ? 'text-(--ui-foreground)'
                                : 'text-(--ui-muted-foreground)'
                            }`}
                          >
                            {preview()?.name ?? 'Choose an institution'}
                          </span>
                          <span class="text-xs text-(--ui-muted-foreground)">
                            {preview()?.subtitle ?? 'Search banks, e-wallets, or cash below'}
                          </span>
                        </div>
                      </div>
                      <span class="shrink-0 rounded-full bg-(--ui-muted) px-2 py-0.5 text-[11px] font-medium text-(--ui-muted-foreground)">
                        {vm().currency()}
                      </span>
                    </div>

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
                              value={vm().customName()}
                              onInput={(event) => vm().setCustomName(event.currentTarget.value)}
                            />
                            <FieldError match="valueMissing">Enter a name.</FieldError>
                          </Field>
                          <Field>
                            <FieldLabel>Icon</FieldLabel>
                            <RadioGroup
                              name="icon"
                              required
                              value={vm().customIcon()}
                              onValueChange={(next) => {
                                if (next && isAccountIcon(next)) {
                                  vm().setCustomIcon(next);
                                }
                              }}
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
                              value={vm().customColor()}
                              onValueChange={(next) => {
                                if (next && isAccountColor(next)) {
                                  vm().setCustomColor(next);
                                }
                              }}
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
                      <Field name="preset">
                        <FieldLabel>Institution</FieldLabel>
                        <TemplateCombobox
                          name="preset"
                          required
                          groups={presetTemplateGroups}
                          value={vm().selectedPreset()}
                          onValueChange={(next) => vm().setSelectedPreset(next)}
                          placeholder="Search bank, e-wallet, or cash..."
                          triggerLabel="Show banks, e-wallets, and cash"
                          emptyTitle="No matching institution."
                          emptyActionLabel={(q) => `Use "${q}" as custom account`}
                          onEmptyAction={(name) => vm().switchToCustomWithName(name)}
                        />
                        <FieldError match="valueMissing">Choose an institution.</FieldError>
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

              <div class="flex flex-col gap-2">
                <Label class="flex items-center justify-between gap-3 rounded-xl bg-(--ui-background) px-3.5 py-2.5 text-sm">
                  <span class="flex flex-col">
                    <span class="font-medium text-(--ui-foreground)">Default expense</span>
                    <span class="text-xs text-(--ui-muted-foreground)">
                      Preselected for new expenses and subscriptions.
                    </span>
                  </span>
                  <Switch
                    checked={vm().isDefaultExpense()}
                    onCheckedChange={vm().setIsDefaultExpense}
                  >
                    <SwitchThumb />
                  </Switch>
                </Label>
                <Label class="flex items-center justify-between gap-3 rounded-xl bg-(--ui-background) px-3.5 py-2.5 text-sm">
                  <span class="flex flex-col">
                    <span class="font-medium text-(--ui-foreground)">Default income</span>
                    <span class="text-xs text-(--ui-muted-foreground)">
                      Preselected for new income and salaries.
                    </span>
                  </span>
                  <Switch
                    checked={vm().isDefaultIncome()}
                    onCheckedChange={vm().setIsDefaultIncome}
                  >
                    <SwitchThumb />
                  </Switch>
                </Label>
              </div>

              <FormMessage error={vm().error()} />
              <div class="flex justify-end gap-2 pt-1">
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm().pending()}
                >
                  {vm().pending()
                    ? 'Saving...'
                    : vm().editedAccount()
                      ? 'Save changes'
                      : 'Add account'}
                </Button>
              </div>
            </form>
          )}
        </Show>
      </ActionSheet>

      <ActionSheet
        open={vm().adjusting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm().closeAdjust();
          }
        }}
      >
        <Show when={vm().adjusting()} keyed>
          {(account) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void vm().adjust(event.currentTarget);
              }}
            >
              <ActionSheetTitle>Adjust {account.name}</ActionSheetTitle>
              <p class="-mt-2 text-xs text-(--ui-muted-foreground)">
                Current balance:{' '}
                <strong class="font-medium text-(--ui-foreground) tabular-nums">
                  {formatMoney(account.balance, account.currency)}
                </strong>
              </p>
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
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm().pending()}
                >
                  {vm().pending() ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          )}
        </Show>
      </ActionSheet>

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
            <AlertDialogDescription class="flex flex-col gap-2 text-sm text-(--ui-muted-foreground)">
              <span>
                <strong class="font-medium text-(--ui-foreground)">Archive</strong> hides this
                account from pickers while keeping all transaction history.
              </span>
              <span>
                <strong class="font-medium text-(--ui-foreground)">Delete permanently</strong>{' '}
                removes the account and its transactions. Transfers with other accounts remain on
                those accounts as expenses or income.
              </span>
            </AlertDialogDescription>
            <FormMessage error={vm().error()} />
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <div class="flex flex-wrap gap-2">
                <Button
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm().pending()}
                  onClick={() => vm().remove(false)}
                >
                  {vm().pending() ? 'Working...' : 'Archive'}
                </Button>
                <Button
                  data-variant="destructive"
                  class="h-9 rounded-full px-4"
                  disabled={vm().pending()}
                  onClick={() => vm().remove(true)}
                >
                  Delete permanently
                </Button>
              </div>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
