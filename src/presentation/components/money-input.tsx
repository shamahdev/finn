import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For, Show } from 'solid-js';

import {
  currencies,
  formatMoneyTyping,
  minorUnitStep,
  moneyFormat,
  moneyLocaleFor,
  toMajorUnits,
  toMinorUnits,
} from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { FieldLabelWithHelp } from './help-tooltip';

// Submits the amount in major units under `name`; read it with `readMinorUnits`.
export function MoneyInput(props: {
  name: string;
  currency: Currency;
  defaultMinorUnits?: number | undefined;
  required?: boolean;
  min?: number;
  ariaLabel?: string;
  controlClass?: string;
  onMinorUnitsChange?: (minor: number | null) => void;
}) {
  return (
    <NumberInput
      name={props.name}
      required={props.required}
      min={props.min}
      locale={moneyLocaleFor(props.currency)}
      format={moneyFormat(props.currency)}
      step={minorUnitStep(props.currency)}
      defaultValue={
        props.defaultMinorUnits === undefined
          ? undefined
          : toMajorUnits(props.defaultMinorUnits, props.currency)
      }
      onValueChange={(value) =>
        props.onMinorUnitsChange?.(value === null ? null : toMinorUnits(value, props.currency))
      }
    >
      <NumberInputGroup class="w-full">
        <NumberInputControl
          aria-label={props.ariaLabel}
          inputmode={props.currency === 'IDR' ? 'numeric' : 'decimal'}
          enterkeyhint="done"
          class={props.controlClass ?? 'w-full'}
          onInput={(event) => {
            if (event.isComposing) {
              return;
            }
            const input = event.currentTarget;
            const next = formatMoneyTyping(
              input.value,
              input.selectionStart ?? input.value.length,
              props.currency,
              event.inputType === 'deleteContentBackward',
            );
            input.value = next.text;
            input.setSelectionRange(next.caret, next.caret);
          }}
        />
      </NumberInputGroup>
    </NumberInput>
  );
}

export function CurrencyMoneyInput(props: {
  name: string;
  label: string;
  help?: string;
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  currencyDisabled?: boolean;
  defaultMinorUnits?: number | undefined;
  required?: boolean;
  min?: number;
  onMinorUnitsChange?: (minor: number | null) => void;
}) {
  return (
    <Field class="min-w-0">
      {props.help ? (
        <FieldLabelWithHelp label={props.label} help={props.help} />
      ) : (
        <FieldLabel>{props.label}</FieldLabel>
      )}
      <div class="flex items-stretch">
        <div class="min-w-0 flex-1">
          <Show when={props.currency} keyed>
            {(currency) => (
              <MoneyInput
                name={props.name}
                required={props.required}
                min={props.min}
                currency={currency}
                defaultMinorUnits={props.defaultMinorUnits}
                controlClass="w-full rounded-e-none border-e-0 focus-visible:z-10"
                onMinorUnitsChange={props.onMinorUnitsChange}
              />
            )}
          </Show>
        </div>
        <div class="w-22 shrink-0">
          <Select
            value={props.currency}
            disabled={props.currencyDisabled}
            onValueChange={(next) => next && props.onCurrencyChange(next)}
          >
            <SelectTrigger
              aria-label="Currency"
              class="w-full min-w-0 rounded-s-none bg-(--ui-muted) focus-visible:z-10"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <For each={currencies}>
                {(currency) => <SelectItem value={currency}>{currency}</SelectItem>}
              </For>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Show when={props.required}>
        <FieldError match="valueMissing">Enter an amount.</FieldError>
      </Show>
    </Field>
  );
}

export const readMinorUnits = (data: FormData, name: string, currency: Currency) => {
  const raw = String(data.get(name) ?? '');
  return raw === '' ? 0 : toMinorUnits(Number(raw), currency);
};
