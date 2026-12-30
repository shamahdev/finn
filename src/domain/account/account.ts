import { Data, Schema } from 'effect';

import { Currency, MinorUnits } from '../money/money';
import { UserId } from '../user/user';
import { accountColors, accountIcons, accountPreset, accountPresetIds } from './account-presets';

export const AccountId = Schema.String.pipe(Schema.brand('AccountId'));
export type AccountId = typeof AccountId.Type;

export const AccountIcon = Schema.Literals(accountIcons);
export type AccountIcon = typeof AccountIcon.Type;

export const AccountColor = Schema.Literals(accountColors);
export type AccountColor = typeof AccountColor.Type;

export const AccountPresetId = Schema.Literals(accountPresetIds);
export type AccountPresetId = typeof AccountPresetId.Type;

export const AccountName = Schema.Trim.check(
  Schema.isMinLength(1, { message: 'Enter a name.' }),
  Schema.isMaxLength(50, { message: 'Use at most 50 characters.' }),
);

export const AccountNumber = Schema.Trim.check(
  Schema.isMaxLength(32, { message: 'Use at most 32 characters.' }),
);

export const AccountLabel = Schema.Trim.check(
  Schema.isMaxLength(40, { message: 'Use at most 40 characters.' }),
);

export const Account = Schema.Struct({
  id: AccountId,
  userId: UserId,
  name: Schema.NonEmptyString,
  preset: Schema.NullOr(AccountPresetId),
  icon: AccountIcon,
  color: Schema.String,
  currency: Currency,
  startingBalance: MinorUnits,
  archived: Schema.Boolean,
  isDefaultExpense: Schema.Boolean,
  isDefaultIncome: Schema.Boolean,
  accountNumber: Schema.NullOr(Schema.String),
  label: Schema.NullOr(Schema.String),
  sortOrder: Schema.Number,
});
export type Account = typeof Account.Type;

export type NewAccount = Omit<Account, 'id' | 'archived' | 'sortOrder'>;

export type AccountWithBalance = Account & { readonly balance: number };

export const defaultCashAccountId = (userId: UserId): AccountId => AccountId.make(`cash-${userId}`);

export const defaultCashAccountFor = (userId: UserId, currency: Currency = 'IDR'): Account => ({
  id: defaultCashAccountId(userId),
  userId,
  preset: 'cash',
  ...accountPreset('cash'),
  currency,
  startingBalance: 0,
  archived: false,
  isDefaultExpense: false,
  isDefaultIncome: false,
  accountNumber: null,
  label: null,
  sortOrder: 0,
});

export const defaultAccountForKind = <
  T extends Pick<Account, 'id' | 'archived' | 'isDefaultExpense' | 'isDefaultIncome'>,
>(
  accounts: ReadonlyArray<T>,
  kind: 'expense' | 'income' | 'transfer',
): T['id'] | null => {
  const active = accounts.filter((a) => !a.archived);
  if (kind === 'income') {
    return active.find((a) => a.isDefaultIncome)?.id ?? active[0]?.id ?? null;
  }
  return active.find((a) => a.isDefaultExpense)?.id ?? active[0]?.id ?? null;
};

export class AccountNotFound extends Data.TaggedError('AccountNotFound') {
  override get message() {
    return 'That Account no longer exists.';
  }
}

export class DefaultCashAccountProtected extends Data.TaggedError('DefaultCashAccountProtected') {
  override get message() {
    return 'Cash is always available and cannot be archived, deleted, or changed into another Account.';
  }
}
