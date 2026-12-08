import {
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from '@ui-sdk/solid/date-picker';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Show } from 'solid-js';

import { FieldLabelWithHelp } from './help-tooltip';
import { CalendarIcon, XIcon } from './icons';

export function DateField(props: {
  name: string;
  label: string;
  help?: string;
  required?: boolean;
  defaultValue?: string;
  class?: string;
}) {
  return (
    <Field name={props.name} class={props.class}>
      {props.help ? (
        <FieldLabelWithHelp label={props.label} help={props.help} />
      ) : (
        <FieldLabel>{props.label}</FieldLabel>
      )}
      <DatePicker
        locale="en-GB"
        required={props.required}
        defaultValue={props.defaultValue || undefined}
      >
        <DatePickerInput />
        <Show when={!props.required}>
          <DatePickerClear>
            <XIcon class="size-3.5" />
          </DatePickerClear>
        </Show>
        <DatePickerTrigger>
          <CalendarIcon class="size-3.5" />
        </DatePickerTrigger>
        <DatePickerContent />
      </DatePicker>
      <Show when={props.required}>
        <FieldError match="valueMissing">Choose a date.</FieldError>
      </Show>
    </Field>
  );
}
