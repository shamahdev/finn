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

const onlyDigits = (value: string) => value.replaceAll(/\D/g, '');

export type TypedMoney = { readonly text: string; readonly caret: number };

// Formats an amount while it is being typed, and says where the caret goes.
// `deletingBack` moves the caret past a thousands separator, so the next
// Backspace reaches a digit.
export const formatMoneyTyping = (
  text: string,
  caret: number,
  currency: Currency,
  deletingBack = false,
): TypedMoney => {
  const digits = fractionDigits[currency];
  const [group, decimal] = currency === 'IDR' ? ['.', ','] : [',', '.'];
  // Rupiah has no cents, so a pasted "470.020,00" loses its last part.
  const source = digits === 0 ? text.replace(/,\d{0,2}\s*$/, '') : text;
  const decimalAt = digits === 0 ? -1 : source.indexOf(decimal);
  const whole = onlyDigits(decimalAt === -1 ? source : source.slice(0, decimalAt));
  const fraction =
    decimalAt === -1 ? '' : decimal + onlyDigits(source.slice(decimalAt)).slice(0, digits);
  const sign = source.trimStart().startsWith('-') ? '-' : '';
  if (whole === '' && fraction === '') {
    return { text: sign, caret: sign.length };
  }

  const grouped = (whole.replace(/^0+(?=\d)/, '') || '0').replaceAll(/\B(?=(\d{3})+$)/g, group);
  const start = sign + splitMoneyParts(0, currency).prefix;
  const formatted = start + grouped + fraction;

  const counts = (char: string) => /\d/.test(char) || (digits > 0 && char === decimal);
  let after = source.slice(caret).split('').filter(counts).length;
  let position = formatted.length;
  while (after > 0 && position > start.length) {
    position -= 1;
    if (counts(formatted.charAt(position))) {
      after -= 1;
    }
  }
  if (deletingBack && formatted.charAt(position - 1) === group && position > start.length) {
    position -= 1;
  }
  return { text: formatted, caret: position };
};

// Reads an amount written by `formatMoneyTyping`. Text without a digit has none.
export const parseMoneyText = (text: string, currency: Currency): number | null => {
  const [whole = '', fraction = ''] = currency === 'IDR' ? [text] : text.split('.');
  const digits = onlyDigits(whole);
  return digits === '' ? null : toMinorUnits(Number(`${digits}.${onlyDigits(fraction)}`), currency);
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
