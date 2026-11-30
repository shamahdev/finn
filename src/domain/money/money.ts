import { Schema } from 'effect';

import { currencies } from './amounts';

export const Currency = Schema.Literals(currencies);
export type Currency = typeof Currency.Type;

// An amount in the currency's minor unit: whole rupiah, or US cents (ADR 0005).
export const MinorUnits = Schema.Int;
