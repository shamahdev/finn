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

export const moneyLocaleFor = (currency: Currency) => (currency === 'USD' ? 'en-US' : 'id-ID');

export const formatMoney = (minor: number, currency: Currency) =>
  new Intl.NumberFormat(moneyLocaleFor(currency), moneyFormat(currency)).format(
    toMajorUnits(minor, currency),
  );

// Converts an amount in minor units, rounding to the target's minor unit (ADR 0005).
export const convertAmount = (
  minor: number,
  from: Currency,
  to: Currency,
  rate: { readonly idrPerUsd: number },
): number => {
  if (from === to) {
    return minor;
  }
  const major = toMajorUnits(minor, from);
  return toMinorUnits(from === 'USD' ? major * rate.idrPerUsd : major / rate.idrPerUsd, to);
};
