import {
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from '@ui-sdk/solid/date-picker';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Show } from 'solid-js';

import { FieldLabelWithHelp } from './help-tooltip';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from './icons';

export function DateField(props: {
  name: string;
  label: string;
  help?: string;
  required?: boolean;
  defaultValue?: string;
  // Controls the field together with `onValueChange`.
  value?: string | null;
  onValueChange?: (value: string | null) => void;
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
        fixedWeeks
        required={props.required}
        defaultValue={props.defaultValue || undefined}
        value={props.value}
        onValueChange={(next) => props.onValueChange?.(typeof next === 'string' ? next : null)}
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
        <DatePickerContent>
          <div class="col-span-full flex items-center justify-between gap-2">
            <CalendarPrevious data-variant="ghost">
              <ChevronLeftIcon class="size-4" />
            </CalendarPrevious>
            <CalendarHeading />
            <CalendarNext data-variant="ghost">
              <ChevronRightIcon class="size-4" />
            </CalendarNext>
          </div>
          <CalendarGrid />
        </DatePickerContent>
      </DatePicker>
      <Show when={props.required}>
        <FieldError match="valueMissing">Choose a date.</FieldError>
      </Show>
    </Field>
  );
}
