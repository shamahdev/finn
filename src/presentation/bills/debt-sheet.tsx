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
} from '../../domain/account/account-presets';
import { lenderPresets } from '../../domain/debt/debt-terms';
import { AccountBadge, AccountIconGlyph, LenderBadge } from '../components/account-badge';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import { SlidersHorizontalIcon } from '../components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../components/money-input';
import type { createDebtsViewModel } from '../debts/debts.view-model';

const lenderGroups = [
  { label: 'Banks', items: lenderPresets.filter((p) => p.kind === 'bank') },
  { label: 'Paylater', items: lenderPresets.filter((p) => p.kind === 'paylater') },
  { label: 'People', items: lenderPresets.filter((p) => p.kind === 'person') },
];

function PercentInput(props: {
  name: string;
  defaultValue: number;
  ariaLabel?: string;
  onChange?: (value: number | null) => void;
}) {
  return (
    <NumberInput
      name={props.name}
      min={0}
      max={100}
      step={0.01}
      locale="id-ID"
      format={{ style: 'unit', unit: 'percent', maximumFractionDigits: 2 }}
      defaultValue={props.defaultValue}
      onValueChange={(value) => props.onChange?.(value)}
    >
      <NumberInputGroup class="w-full">
        <NumberInputControl aria-label={props.ariaLabel} class="w-full" />
      </NumberInputGroup>
    </NumberInput>
  );
}

export function DebtSheet(props: { vm: ReturnType<typeof createDebtsViewModel>; today: string }) {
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

        <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
          <Field>
            <FieldLabelWithHelp
              label="Lender"
              help="A Debt is not an Account, and taking one on is not a Transaction. Preset terms are starting values; check them against your contract."
            />
            <Select
              value={props.vm.lenderId()}
              onValueChange={(next) => next && props.vm.chooseLender(next)}
            >
              <SelectTrigger class="w-full bg-(--ui-surface)">
                <SelectValueIcon />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <For each={lenderGroups}>
                  {(group) => (
                    <SelectGroup>
                      <SelectGroupLabel>{group.label}</SelectGroupLabel>
                      <For each={group.items}>
                        {(preset) => (
                          <SelectItem value={preset.id}>
                            <SelectItemIcon>
                              <LenderBadge size="sm" lender={{ preset: preset.id }} />
                            </SelectItemIcon>
                            {preset.name}
                          </SelectItem>
                        )}
                      </For>
                    </SelectGroup>
                  )}
                </For>
                <SelectItem value="custom">
                  <SelectItemIcon>
                    <SlidersHorizontalIcon class="size-4" />
                  </SelectItemIcon>
                  Custom lender
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Show when={props.vm.lenderId() === 'custom'}>
            <Field name="lenderName">
              <FieldLabel>Lender name</FieldLabel>
              <Input required maxlength={80} class="bg-(--ui-surface)" />
              <FieldError match="valueMissing">Enter the Lender name.</FieldError>
            </Field>
            <div class="flex flex-col gap-3 sm:flex-row">
              <Field class="min-w-0 flex-1">
                <FieldLabel>Icon</FieldLabel>
                <Select name="icon" defaultValue="wallet">
                  <SelectTrigger class="w-full bg-(--ui-surface)">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={accountIcons}>
                      {(icon) => (
                        <SelectItem value={icon}>
                          <SelectItemIcon>
                            <AccountIconGlyph icon={icon} class="size-4" />
                          </SelectItemIcon>
                          {accountIconLabels[icon]}
                        </SelectItem>
                      )}
                    </For>
                  </SelectContent>
                </Select>
              </Field>
              <Field class="min-w-0 flex-1">
                <FieldLabel>Color</FieldLabel>
                <Select name="color" defaultValue={accountColors[8]}>
                  <SelectTrigger class="w-full bg-(--ui-surface)">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={accountColors}>
                      {(color) => (
                        <SelectItem value={color}>
                          <SelectItemIcon>
                            <span
                              class="inline-block size-3.5 rounded-full"
                              style={{ 'background-color': color }}
                            />
                          </SelectItemIcon>
                          {accountColorNames[color]}
                        </SelectItem>
                      )}
                    </For>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Show>
        </div>

        <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
          <h3 class="text-sm font-semibold">Repayment terms</h3>
          <SegmentedControl
            aria-label="Debt entry mode"
            value={props.vm.entryMode()}
            onValueChange={(next) => next && props.vm.setEntryMode(next)}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="monthly">Monthly amount</SegmentedControlItem>
            <SegmentedControlItem value="terms">Calculate from terms</SegmentedControlItem>
          </SegmentedControl>
          <Show
            when={props.vm.entryMode() === 'terms'}
            fallback={
              <Show when={props.vm.formTerms()} keyed>
                {(form) => (
                  <>
                    <CurrencyMoneyInput
                      name="installment"
                      label="Monthly payment"
                      help="Final amount you pay each month, including any interest or fees."
                      required
                      min={0}
                      currency={form.currency}
                      onCurrencyChange={(next) => props.vm.setCurrency(next)}
                    />
                    <Field>
                      <FieldLabelWithHelp
                        label="Tenor (months)"
                        help={`Usual: ${form.terms.tenors.join(', ')}. One time is 1.`}
                      />
                      <NumberInput
                        name="tenor"
                        required
                        min={1}
                        max={120}
                        defaultValue={form.terms.tenors[0] ?? 1}
                        onValueChange={(value) => props.vm.setTenor(value)}
                      >
                        <NumberInputGroup class="w-full">
                          <NumberInputControl class="w-full bg-(--ui-surface)" />
                        </NumberInputGroup>
                      </NumberInput>
                    </Field>
                  </>
                )}
              </Show>
            }
          >
            <Show when={props.vm.formTerms()} keyed>
              {(form) => (
                <>
                  <CurrencyMoneyInput
                    name="principal"
                    label="Principal"
                    required
                    min={0}
                    currency={form.currency}
                    onCurrencyChange={(next) => props.vm.setCurrency(next)}
                    onMinorUnitsChange={props.vm.setPrincipal}
                  />
                  <div class="flex flex-col gap-3 sm:flex-row">
                    <Field class="min-w-0 flex-1">
                      <FieldLabel>Flat rate per month</FieldLabel>
                      <PercentInput
                        name="ratePercent"
                        defaultValue={form.terms.monthlyRateBasisPoints / 100}
                        onChange={props.vm.setRatePercent}
                      />
                    </Field>
                    <Field class="flex-1">
                      <FieldLabelWithHelp
                        label="Tenor (months)"
                        help={`Usual: ${form.terms.tenors.join(', ')}. One time is 1.`}
                      />
                      <NumberInput
                        name="tenor"
                        required
                        min={1}
                        max={120}
                        defaultValue={form.terms.tenors[0] ?? 1}
                        onValueChange={(value) => props.vm.setTenor(value)}
                      >
                        <NumberInputGroup class="w-full">
                          <NumberInputControl class="w-full bg-(--ui-surface)" />
                        </NumberInputGroup>
                      </NumberInput>
                    </Field>
                  </div>
                  <Field>
                    <FieldLabelWithHelp
                      label="Admin fee"
                      help="Taken from the amount you receive."
                    />
                    <SegmentedControl
                      value={props.vm.feeKind()}
                      onValueChange={(next) => next && props.vm.setFeeKind(next)}
                    >
                      <SegmentedControlIndicator />
                      <SegmentedControlItem value="percent">Percentage</SegmentedControlItem>
                      <SegmentedControlItem value="fixed">Fixed amount</SegmentedControlItem>
                    </SegmentedControl>
                  </Field>
                  <Show
                    when={props.vm.feeKind() === 'percent'}
                    fallback={
                      <Field>
                        <MoneyInput
                          name="adminFeeAmount"
                          ariaLabel="Admin fee amount"
                          min={0}
                          currency={form.currency}
                          defaultMinorUnits={form.feeAmount}
                        />
                      </Field>
                    }
                  >
                    <Field>
                      <PercentInput
                        name="adminFeePercent"
                        ariaLabel="Admin fee percentage"
                        defaultValue={form.feePercent}
                      />
                    </Field>
                  </Show>
                  <Field>
                    <FieldLabel>Monthly fee</FieldLabel>
                    <MoneyInput
                      name="monthlyFee"
                      min={0}
                      currency={form.currency}
                      defaultMinorUnits={form.terms.monthlyFee}
                      onMinorUnitsChange={props.vm.setMonthlyFee}
                    />
                  </Field>
                  <Field>
                    <FieldLabelWithHelp
                      label="Installment"
                      help="(principal + principal × rate × tenor) ÷ tenor + monthly fee. Change it to match your bill."
                    />
                    <Show when={props.vm.installmentDefault()} keyed>
                      {(suggested) => (
                        <MoneyInput
                          name="installment"
                          min={0}
                          currency={suggested.currency}
                          defaultMinorUnits={suggested.amount}
                        />
                      )}
                    </Show>
                  </Field>
                </>
              )}
            </Show>
          </Show>
        </div>

        <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
          <h3 class="text-sm font-semibold">Schedule and disbursement</h3>
          <div class="flex flex-col gap-3 sm:flex-row">
            <Field class="sm:w-32">
              <FieldLabel>Due day</FieldLabel>
              <NumberInput name="dueDay" required min={1} max={31} defaultValue={5}>
                <NumberInputGroup class="w-full">
                  <NumberInputControl class="w-full bg-(--ui-surface)" />
                </NumberInputGroup>
              </NumberInput>
            </Field>
            <DateField
              name="start"
              label="Taken on"
              required
              defaultValue={props.today}
              class="min-w-0 flex-1"
            />
          </div>
          <Field>
            <FieldLabelWithHelp
              label="Disbursed to (optional)"
              help="For a cash loan, records the principal minus the admin fee as an Income in Loan Disbursement."
            />
            <Select name="disbursedTo" defaultValue="none">
              <SelectTrigger class="w-full bg-(--ui-surface)">
                <SelectValueIcon />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Do not record an Income</SelectItem>
                <For each={props.vm.usableAccounts()}>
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
          </Field>
        </div>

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
