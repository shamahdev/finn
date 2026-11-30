// Plain helpers with no Effect import, so client code can use them (ADR 0004).

export const currencies = ['IDR', 'USD'] as const;
export type Currency = (typeof currencies)[number];

const fractionDigits: Record<Currency, number> = { IDR: 0, USD: 2 };

export const minorUnitStep = (currency: Currency) => 10 ** -fractionDigits[currency];

export const toMinorUnits = (major: number, currency: Currency) =>
  Math.round(major * 10 ** fractionDigits[currency]);

export const toMajorUnits = (minor: number, currency: Currency) =>
  minor / 10 ** fractionDigits[currency];

export const moneyFormat = (currency: Currency): Intl.NumberFormatOptions => ({
  style: 'currency',
  currency,
  minimumFractionDigits: fractionDigits[currency],
  maximumFractionDigits: fractionDigits[currency],
});

export const moneyLocale = 'id-ID';

export const formatMoney = (minor: number, currency: Currency) =>
  new Intl.NumberFormat(moneyLocale, moneyFormat(currency)).format(toMajorUnits(minor, currency));
