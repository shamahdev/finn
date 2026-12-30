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
import { ActionSheet, ActionSheetHeader, ActionSheetSubmit } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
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
        <ActionSheetHeader>{draft()?.id ? 'Edit template' : 'New template'}</ActionSheetHeader>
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
        <ActionSheetSubmit error={props.vm.error()} disabled={props.vm.pending()}>
          Save
        </ActionSheetSubmit>
      </form>
    </ActionSheet>
  );
}
