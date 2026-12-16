import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { For, Show } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import type { Category } from '../../domain/category/category';
import { AccountBadge } from '../components/account-badge';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FrequencyField } from '../components/frequency-field';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import { CurrencyMoneyInput, MoneyInput } from '../components/money-input';
import type { createSubscriptionsViewModel } from '../subscriptions/subscriptions.view-model';

export function SubscriptionSheet(props: {
  vm: ReturnType<typeof createSubscriptionsViewModel>;
  categories: ReadonlyArray<Category>;
  today: string;
}) {
  return (
    <ActionSheet
      open={props.vm.editing() !== null}
      onOpenChange={(open) => {
        if (!open) {
          props.vm.closeEdit();
        }
      }}
    >
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void props.vm.save(event.currentTarget);
        }}
      >
        <ActionSheetTitle>
          {props.vm.edited() ? 'Edit subscription' : 'Add subscription'}
        </ActionSheetTitle>
        <Show when={props.vm.edited()}>
          <ActionSheetDescription>
            Changes apply to the next postings. Expenses already recorded keep their amounts.
          </ActionSheetDescription>
        </Show>
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input
            required
            maxlength={80}
            placeholder="e.g. Spotify"
            defaultValue={props.vm.edited()?.name ?? ''}
          />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Pay from</FieldLabel>
          <Select
            name="accountId"
            required
            placeholder="Choose an Account"
            defaultValue={
              props.vm.edited()?.accountId ??
              defaultAccountForKind(props.vm.accountChoices(), 'expense') ??
              undefined
            }
          >
            <SelectTrigger class="w-full">
              <SelectValueIcon />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <For each={props.vm.accountChoices()}>
                {(account) => (
                  <SelectItem value={account.id}>
                    <SelectItemIcon>
                      <AccountBadge
                        size="sm"
                        preset={account.preset}
                        icon={account.icon}
                        color={account.color}
                      />
                    </SelectItemIcon>
                    {account.name} ({account.currency})
                  </SelectItem>
                )}
              </For>
            </SelectContent>
          </Select>
          <FieldError match="valueMissing">Choose an Account.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Category</FieldLabel>
          <CategorySelect
            categories={props.categories}
            kind="expense"
            name="categoryId"
            required
            placeholder="Choose one"
            defaultValue={props.vm.edited()?.categoryId}
          />
          <FieldError match="valueMissing">Choose a Category.</FieldError>
        </Field>
        <CurrencyMoneyInput
          name="basePrice"
          label="Base price"
          help="A USD price paid from an IDR Account is converted at the Exchange rate on its due date."
          required
          min={0}
          currency={props.vm.currency()}
          onCurrencyChange={(next) => props.vm.setCurrency(next)}
          defaultMinorUnits={props.vm.edited()?.basePrice}
        />
        <Show when={props.vm.currency()} keyed>
          {(currency) => (
            <>
              <Field>
                <FieldLabelWithHelp label="Tax" help="Indonesian VAT (PPN) is 11%." />
                <SegmentedControl
                  value={props.vm.taxKind()}
                  onValueChange={(next) => next && props.vm.setTaxKind(next)}
                >
                  <SegmentedControlIndicator />
                  <SegmentedControlItem value="percent">Percentage</SegmentedControlItem>
                  <SegmentedControlItem value="fixed">Fixed amount</SegmentedControlItem>
                </SegmentedControl>
              </Field>
              <Show
                when={props.vm.taxKind() === 'percent'}
                fallback={
                  <Field>
                    <MoneyInput
                      name="taxAmount"
                      ariaLabel="Tax amount"
                      min={0}
                      currency={currency}
                      defaultMinorUnits={(() => {
                        const tax = props.vm.edited()?.tax;
                        return tax?.kind === 'fixed' ? tax.amount : 0;
                      })()}
                    />
                  </Field>
                }
              >
                <Field>
                  <NumberInput
                    name="taxPercent"
                    min={0}
                    max={100}
                    step={0.01}
                    locale="id-ID"
                    format={{ style: 'unit', unit: 'percent', maximumFractionDigits: 2 }}
                    defaultValue={(() => {
                      const tax = props.vm.edited()?.tax;
                      return tax?.kind === 'percent' ? tax.basisPoints / 100 : 11;
                    })()}
                  >
                    <NumberInputGroup class="w-full">
                      <NumberInputControl aria-label="Tax percentage" class="w-full" />
                    </NumberInputGroup>
                  </NumberInput>
                </Field>
              </Show>
            </>
          )}
        </Show>
        <Show when={props.vm.editing()} keyed>
          {(state) => (
            <FrequencyField
              defaultFrequency={state === 'new' ? { unit: 'month', every: 1 } : state.frequency}
            />
          )}
        </Show>
        <DateField
          name="start"
          label="First due date"
          help="Due dates are recorded from today on. Earlier ones are not backfilled."
          required
          defaultValue={props.vm.edited()?.start ?? props.today}
        />
        <DateField
          name="end"
          label="End date (optional)"
          defaultValue={props.vm.edited()?.end ?? ''}
        />
        <FormMessage error={props.vm.error()} />
        <div class="flex justify-end gap-2 pt-1">
          <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
          <Button
            type="submit"
            data-variant="solid"
            class="h-9 rounded-full px-4"
            disabled={props.vm.pending()}
          >
            Save
          </Button>
        </div>
      </form>
    </ActionSheet>
  );
}
