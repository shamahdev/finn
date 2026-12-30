import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { Show } from 'solid-js';

import type { Category } from '../../domain/category/category';
import { AccountPicker } from '../components/account-picker';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { FormMessage } from '../components/form-message';
import { MoneyInput } from '../components/money-input';
import type { TemplatesViewModel } from './templates.view-model';

export function TemplateSheet(props: {
  vm: TemplatesViewModel;
  categories: ReadonlyArray<Category>;
}) {
  const draft = () => props.vm.editing();

  return (
    <ActionSheet
      open={draft() !== null}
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
        <ActionSheetTitle>{draft()?.id ? 'Edit template' : 'New template'}</ActionSheetTitle>
        <SegmentedControl
          aria-label="Template kind"
          value={props.vm.kind()}
          onValueChange={(next) => next && props.vm.setKind(next)}
        >
          <SegmentedControlIndicator />
          <SegmentedControlItem value="expense">Expense</SegmentedControlItem>
          <SegmentedControlItem value="income">Income</SegmentedControlItem>
        </SegmentedControl>
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input
            required
            maxlength={50}
            placeholder="e.g. Morning coffee"
            defaultValue={draft()?.name ?? ''}
          />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Account</FieldLabel>
          <AccountPicker
            required
            accounts={props.vm.accountChoices()}
            value={props.vm.accountId()}
            onValueChange={props.vm.setAccountId}
          />
          <FieldError match="valueMissing">Choose an Account.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Category</FieldLabel>
          <Show when={props.vm.kind()} keyed>
            {(kind) => (
              <CategorySelect
                categories={props.categories}
                kind={kind}
                name="categoryId"
                required
                defaultValue={draft()?.kind === kind ? draft()?.categoryId : undefined}
              />
            )}
          </Show>
          <FieldError match="valueMissing">Choose a Category.</FieldError>
        </Field>
        <Field>
          <FieldLabel>Amount</FieldLabel>
          <Show when={props.vm.currency()} keyed>
            {(currency) => (
              <MoneyInput
                name="amount"
                required
                min={0}
                currency={currency}
                defaultMinorUnits={draft()?.amount}
              />
            )}
          </Show>
          <FieldError match="valueMissing">Enter an amount.</FieldError>
        </Field>
        <Field name="note">
          <FieldLabel>Note</FieldLabel>
          <Input maxlength={200} placeholder="Optional note" defaultValue={draft()?.note ?? ''} />
        </Field>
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
