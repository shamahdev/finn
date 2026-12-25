import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { Show } from 'solid-js';

import { lenderPresets, lenderProducts, otherLenderId } from '../../domain/debt/debt-terms';
import type { LenderKind } from '../../domain/debt/debt-terms';
import { LenderBadge } from '../components/account-badge';
import { AccountPicker } from '../components/account-picker';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import { CurrencyMoneyInput, MoneyInput } from '../components/money-input';
import { TemplateCombobox } from '../components/template-combobox';
import type { TemplateGroup } from '../components/template-combobox';
import type { createDebtsViewModel } from '../debts/debts.view-model';

const lenderGroup = (label: string, kind: LenderKind): TemplateGroup => ({
  label,
  items: lenderPresets
    .filter((preset) => preset.kind === kind)
    .map((preset) => ({
      value: preset.id,
      label: preset.name,
      keywords: [label, ...(lenderProducts.get(preset.id) ?? [])],
      renderIcon: () => <LenderBadge lender={{ preset: preset.id }} />,
      renderSmallIcon: () => <LenderBadge size="sm" lender={{ preset: preset.id }} />,
    })),
});

const lenderGroups = [
  lenderGroup('Banks', 'bank'),
  lenderGroup('E-wallets', 'e-wallet'),
  lenderGroup('Paylater', 'paylater'),
  lenderGroup('Not listed', 'other'),
];

export function DebtSheet(props: { vm: ReturnType<typeof createDebtsViewModel> }) {
  const isMonthly = () => props.vm.repaymentKind() === 'monthly';

  return (
    <ActionSheet
      open={props.vm.adding()}
      onOpenChange={(open) => {
        if (!open) {
          props.vm.closeAdd();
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
        <ActionSheetTitle>Add debt</ActionSheetTitle>

        <Field name="lender">
          <FieldLabelWithHelp
            label="Lender"
            help="Who you owe. For a paylater run by an e-wallet or bank, choose that one: GoPay for GoPayLater, ShopeePay for SPayLater."
          />
          <TemplateCombobox
            name="lender"
            required
            groups={lenderGroups}
            value={props.vm.lenderId()}
            onValueChange={props.vm.setLenderId}
            placeholder="Search lenders..."
            triggerLabel="Show lenders"
            emptyTitle="No matching lender. Choose Others."
          />
          <FieldError match="valueMissing">Choose a Lender.</FieldError>
        </Field>
        <Field name="label">
          <FieldLabel>Label (optional)</FieldLabel>
          <Input
            maxlength={80}
            placeholder={
              props.vm.lenderId() === otherLenderId ? 'e.g. Bike, from Mum' : 'e.g. New phone'
            }
          />
        </Field>

        <DateField
          name="start"
          label="Taken on"
          help="The day you borrowed or bought. The first payment falls after it."
          required
          value={props.vm.start()}
          onValueChange={props.vm.setStart}
        />

        <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
          <SegmentedControl
            aria-label="Repayment"
            value={props.vm.repaymentKind()}
            onValueChange={(next) => next && props.vm.setRepaymentKind(next)}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
            <SegmentedControlItem value="one-time">One time</SegmentedControlItem>
          </SegmentedControl>
          <CurrencyMoneyInput
            name="amount"
            label={isMonthly() ? 'Monthly payment' : 'Amount to repay'}
            help={
              isMonthly()
                ? 'What you pay each month, including any interest or fees.'
                : 'The final amount you pay, including any interest or fees.'
            }
            required
            min={0}
            currency={props.vm.currency()}
            onCurrencyChange={props.vm.setCurrency}
            onMinorUnitsChange={props.vm.setAmount}
          />
          <Show
            when={isMonthly()}
            fallback={
              <DateField
                name="dueDate"
                label="Due date"
                required
                value={props.vm.dueDate()}
                onValueChange={props.vm.setDueDate}
              />
            }
          >
            <div class="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>Number of months</FieldLabel>
                <NumberInput
                  name="tenor"
                  required
                  min={1}
                  max={120}
                  value={props.vm.tenor()}
                  onValueChange={props.vm.setTenor}
                >
                  <NumberInputGroup class="w-full">
                    <NumberInputControl class="w-full bg-(--ui-surface)" />
                  </NumberInputGroup>
                </NumberInput>
              </Field>
              <Field>
                <FieldLabel>Due day each month</FieldLabel>
                <NumberInput
                  name="dueDay"
                  required
                  min={1}
                  max={31}
                  value={props.vm.dueDay()}
                  onValueChange={props.vm.setDueDay}
                >
                  <NumberInputGroup class="w-full">
                    <NumberInputControl class="w-full bg-(--ui-surface)" />
                  </NumberInputGroup>
                </NumberInput>
              </Field>
            </div>
          </Show>
          <p class="m-0 text-xs text-(--ui-muted-foreground)" aria-live="polite">
            {props.vm.repaymentSummary() ??
              (isMonthly()
                ? 'Enter the monthly payment to see your schedule.'
                : 'Enter the amount to see what you will pay.')}
          </p>
        </div>

        <Field>
          <FieldLabelWithHelp
            label="Cash received in (optional)"
            help="Only for a loan paid out in cash. Choose the Account it arrived in, and Finn records it as an Income. Leave it empty for purchases."
          />
          <AccountPicker
            accounts={props.vm.usableAccounts()}
            value={props.vm.disbursedTo()}
            onValueChange={props.vm.setDisbursedTo}
          />
        </Field>
        <Show when={props.vm.disbursedTo() !== null}>
          <Field>
            <FieldLabel>Amount received</FieldLabel>
            <Show when={props.vm.currency()} keyed>
              {(currency) => <MoneyInput name="received" required min={0} currency={currency} />}
            </Show>
            <FieldError match="valueMissing">Enter the amount you received.</FieldError>
          </Field>
        </Show>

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
