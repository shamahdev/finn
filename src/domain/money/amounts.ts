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

export type MoneyDisplayParts = {
  readonly prefix: string;
  readonly main: string;
  readonly suffix: string;
};

export const splitMoneyParts = (minor: number, currency: Currency): MoneyDisplayParts => {
  const parts = new Intl.NumberFormat(
    moneyLocaleFor(currency),
    moneyFormat(currency),
  ).formatToParts(toMajorUnits(minor, currency));
  let prefix = '';
  let main = '';
  let suffix = '';
  let seenInteger = false;
  let inFraction = false;

  for (const part of parts) {
    if (part.type === 'decimal' || part.type === 'fraction') {
      inFraction = true;
      suffix += part.value;
      continue;
    }
    if (inFraction) {
      suffix += part.value;
      continue;
    }
    if (part.type === 'integer' || part.type === 'group') {
      seenInteger = true;
      main += part.value;
      continue;
    }
    if (!seenInteger) {
      prefix += part.value;
    } else {
      suffix += part.value;
    }
  }

  return { prefix, main, suffix };
};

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
