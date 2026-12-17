export const MASKED_MONEY = '••••••';
export const MASKED_ACCOUNT = '••••';

export const maskAccountNumberDisplay = (value: string): string => {
  const digits = value.replaceAll(/\s+/g, '');
  if (digits.length <= 4) {
    return `•••• ${digits}`;
  }
  return `•••• ${digits.slice(-4)}`;
};
