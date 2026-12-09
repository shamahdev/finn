// Plain constants with no Effect import, so client code can use them (ADR 0004).

const isOneOf =
  <T extends string>(values: ReadonlyArray<T>) =>
  (value: string): value is T =>
    values.some((v) => v === value);

export const accountIcons = [
  'bank',
  'wallet',
  'cash',
  'card',
  'phone',
  'piggy-bank',
  'briefcase',
  'gift',
] as const;
export type AccountIcon = (typeof accountIcons)[number];
export const isAccountIcon = isOneOf(accountIcons);

export const accountColors = [
  '#2563eb',
  '#0891b2',
  '#059669',
  '#65a30d',
  '#d97706',
  '#dc2626',
  '#db2777',
  '#7c3aed',
  '#475569',
] as const;
export type AccountColor = (typeof accountColors)[number];
export const isAccountColor = isOneOf(accountColors);

export const accountIconLabels: Record<AccountIcon, string> = {
  bank: 'Bank',
  wallet: 'Wallet',
  cash: 'Cash',
  card: 'Card',
  phone: 'Phone',
  'piggy-bank': 'Piggy bank',
  briefcase: 'Briefcase',
  gift: 'Gift',
};

export const accountColorNames: Record<AccountColor, string> = {
  '#2563eb': 'Blue',
  '#0891b2': 'Cyan',
  '#059669': 'Green',
  '#65a30d': 'Lime',
  '#d97706': 'Amber',
  '#dc2626': 'Red',
  '#db2777': 'Pink',
  '#7c3aed': 'Violet',
  '#475569': 'Slate',
};

type PresetDefinition = {
  readonly name: string;
  readonly icon: AccountIcon;
  readonly color: string;
};

// Ready-made Accounts. Colours approximate each brand.
const presetDefinitions = {
  bca: { name: 'BCA', icon: 'bank', color: '#0060af' },
  mandiri: { name: 'Mandiri', icon: 'bank', color: '#003d79' },
  bri: { name: 'BRI', icon: 'bank', color: '#00529c' },
  bni: { name: 'BNI', icon: 'bank', color: '#f15a23' },
  bsi: { name: 'BSI', icon: 'bank', color: '#00a39d' },
  jago: { name: 'Jago', icon: 'bank', color: '#f4b223' },
  seabank: { name: 'SeaBank', icon: 'bank', color: '#ee4d2d' },
  blu: { name: 'Blu', icon: 'bank', color: '#1d9bf0' },
  jenius: { name: 'Jenius', icon: 'bank', color: '#00a9e0' },
  gopay: { name: 'GoPay', icon: 'phone', color: '#00aed6' },
  ovo: { name: 'OVO', icon: 'phone', color: '#4c3494' },
  dana: { name: 'DANA', icon: 'phone', color: '#118eea' },
  shopeepay: { name: 'ShopeePay', icon: 'phone', color: '#ee4d2d' },
  linkaja: { name: 'LinkAja', icon: 'phone', color: '#e82529' },
  cash: { name: 'Cash', icon: 'cash', color: '#059669' },
} satisfies Record<string, PresetDefinition>;

export type AccountPresetId = keyof typeof presetDefinitions;

export const isAccountPresetId = (value: string): value is AccountPresetId =>
  Object.hasOwn(presetDefinitions, value);

export const accountPresetIds: ReadonlyArray<AccountPresetId> =
  Object.keys(presetDefinitions).filter(isAccountPresetId);

export const accountPresets = accountPresetIds.map((id) => ({ id, ...presetDefinitions[id] }));

export const accountPreset = (id: AccountPresetId): PresetDefinition => presetDefinitions[id];

export const isLastActiveCashAccount = (
  account: { readonly preset: string | null; readonly archived: boolean },
  accounts: ReadonlyArray<{ readonly preset: string | null; readonly archived: boolean }>,
): boolean =>
  account.preset === 'cash' &&
  !account.archived &&
  accounts.filter((a) => a.preset === 'cash' && !a.archived).length <= 1;
