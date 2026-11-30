import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';

import {
  minorUnitStep,
  moneyFormat,
  moneyLocale,
  toMajorUnits,
  toMinorUnits,
} from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';

// Submits the amount in major units under `name`; read it with `readMinorUnits`.
export function MoneyInput(props: {
  name: string;
  currency: Currency;
  defaultMinorUnits?: number;
  required?: boolean;
}) {
  return (
    <NumberInput
      name={props.name}
      required={props.required}
      locale={moneyLocale}
      format={moneyFormat(props.currency)}
      step={minorUnitStep(props.currency)}
      defaultValue={
        props.defaultMinorUnits === undefined
          ? undefined
          : toMajorUnits(props.defaultMinorUnits, props.currency)
      }
    >
      <NumberInputGroup class="w-full">
        <NumberInputControl class="w-full" />
      </NumberInputGroup>
    </NumberInput>
  );
}

export const readMinorUnits = (data: FormData, name: string, currency: Currency) => {
  const raw = String(data.get(name) ?? '');
  return raw === '' ? 0 : toMinorUnits(Number(raw), currency);
};
