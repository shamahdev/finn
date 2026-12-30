import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { Show } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import { AccountPicker } from '../components/account-picker';
import {
  ActionSheet,
  ActionSheetDescription,
  ActionSheetHeader,
  ActionSheetSubmit,
} from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FrequencyField } from '../components/frequency-field';
import { CurrencyMoneyInput } from '../components/money-input';
import type { createSalariesViewModel } from '../salaries/salaries.view-model';

export function SalarySheet(props: {
  vm: ReturnType<typeof createSalariesViewModel>;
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
        <ActionSheetHeader>{props.vm.edited() ? 'Edit salary' : 'Add salary'}</ActionSheetHeader>
        <Show when={props.vm.edited()}>
          <ActionSheetDescription>
            Changes apply to the next Paydays. Incomes already recorded keep their dates and
            amounts.
          </ActionSheetDescription>
        </Show>
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input
            required
            maxlength={80}
            placeholder="e.g. Monthly payroll"
            defaultValue={props.vm.edited()?.name ?? ''}
          />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Paid into</FieldLabel>
          <AccountPicker
            name="accountId"
            required
            accounts={props.vm.accountChoices()}
            defaultValue={
              props.vm.edited()?.accountId ??
              defaultAccountForKind(props.vm.accountChoices(), 'income')
            }
          />
          <FieldError match="valueMissing">Choose an Account.</FieldError>
        </Field>
        <CurrencyMoneyInput
          name="amount"
          label="Take-home pay"
          help="The amount that reaches the Account, after tax."
          required
          min={0}
          currency={props.vm.currency()}
          onCurrencyChange={(next) => props.vm.setCurrency(next)}
          defaultMinorUnits={props.vm.edited()?.amount}
        />
        <Show when={props.vm.editing()} keyed>
          {(state) => (
            <FrequencyField
              defaultFrequency={state === 'new' ? { unit: 'month', every: 1 } : state.frequency}
            />
          )}
        </Show>
        <DateField
          name="start"
          label="First Payday"
          help="Paydays are recorded from today on. Earlier ones are not backfilled."
          required
          defaultValue={props.vm.edited()?.start ?? props.today}
        />
        <DateField
          name="end"
          label="End date (optional)"
          defaultValue={props.vm.edited()?.end ?? ''}
        />
        <Label class="finn-inset flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
          If on a weekend, move to the Friday before
          <Switch checked={props.vm.moveWeekend()} onCheckedChange={props.vm.setMoveWeekend}>
            <SwitchThumb />
          </Switch>
        </Label>
        <ActionSheetSubmit error={props.vm.error()} disabled={props.vm.pending()}>
          Save
        </ActionSheetSubmit>
      </form>
    </ActionSheet>
  );
}
