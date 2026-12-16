import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import { AccountBadge } from '../components/account-badge';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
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
        <ActionSheetTitle>{props.vm.edited() ? 'Edit salary' : 'Add salary'}</ActionSheetTitle>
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
          <Select
            name="accountId"
            required
            placeholder="Choose an Account"
            defaultValue={
              props.vm.edited()?.accountId ??
              defaultAccountForKind(props.vm.accountChoices(), 'income') ??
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
        <Label class="flex items-center justify-between gap-3 rounded-xl bg-(--ui-background) px-3.5 py-2.5 text-sm">
          If on a weekend, move to the Friday before
          <Switch checked={props.vm.moveWeekend()} onCheckedChange={props.vm.setMoveWeekend}>
            <SwitchThumb />
          </Switch>
        </Label>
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
