import { Field, FieldLabel } from '@ui-sdk/solid/field';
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
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For, Show, createSignal } from 'solid-js';

import { frequencyUnits } from '../../domain/schedule/recurrence';
import type { Frequency, FrequencyUnit } from '../../domain/schedule/recurrence';

type Choice = 'month' | 'week' | 'year' | 'custom';

const presetChoices = [
  { value: 'month', label: 'Monthly' },
  { value: 'week', label: 'Weekly' },
  { value: 'year', label: 'Yearly' },
  { value: 'custom', label: 'Custom' },
] as const;

const unitLabels: Record<FrequencyUnit, string> = {
  day: 'days',
  week: 'weeks',
  month: 'months',
  year: 'years',
};

const choiceFor = (frequency: Frequency): Choice =>
  frequency.every === 1 && frequency.unit !== 'day' ? frequency.unit : 'custom';

// Submits `frequencyUnit` and `frequencyEvery`; read them with `readFrequency`.
export function FrequencyField(props: { defaultFrequency: Frequency }) {
  const [choice, setChoice] = createSignal<Choice>(choiceFor(props.defaultFrequency));
  const [unit, setUnit] = createSignal<FrequencyUnit>(props.defaultFrequency.unit);

  return (
    <>
      <Field>
        <FieldLabel>Repeats</FieldLabel>
        <SegmentedControl value={choice()} onValueChange={(next) => next && setChoice(next)}>
          <SegmentedControlIndicator />
          <For each={presetChoices}>
            {(preset) => (
              <SegmentedControlItem value={preset.value}>{preset.label}</SegmentedControlItem>
            )}
          </For>
        </SegmentedControl>
      </Field>
      <Show
        when={choice() === 'custom'}
        fallback={
          <>
            <input type="hidden" name="frequencyUnit" value={choice()} />
            <input type="hidden" name="frequencyEvery" value="1" />
          </>
        }
      >
        <div class="flex items-end gap-2">
          <Field class="w-28">
            <FieldLabel>Every</FieldLabel>
            <NumberInput
              name="frequencyEvery"
              required
              min={1}
              max={366}
              defaultValue={props.defaultFrequency.every}
            >
              <NumberInputGroup class="w-full">
                <NumberInputControl class="w-full" />
              </NumberInputGroup>
            </NumberInput>
          </Field>
          <Field class="flex-1">
            <FieldLabel>Unit</FieldLabel>
            <Select
              name="frequencyUnit"
              value={unit()}
              onValueChange={(next) => next && setUnit(next)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <For each={frequencyUnits}>
                  {(value) => <SelectItem value={value}>{unitLabels[value]}</SelectItem>}
                </For>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Show>
    </>
  );
}

const isUnit = (value: string): value is FrequencyUnit =>
  frequencyUnits.some((unit) => unit === value);

export const readFrequency = (data: FormData): Frequency => {
  const unit = String(data.get('frequencyUnit'));
  return { unit: isUnit(unit) ? unit : 'month', every: Number(data.get('frequencyEvery')) || 1 };
};
