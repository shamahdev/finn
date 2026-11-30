import { Data, Schema } from 'effect';

import { Currency, MinorUnits } from '../money/money';
import { UserId } from '../user/user';
import { accountColors, accountIcons, accountPresetIds } from './account-presets';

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
});
export type Account = typeof Account.Type;

export type NewAccount = Omit<Account, 'id' | 'archived'>;

export type AccountWithBalance = Account & { readonly balance: number };

export class AccountNotFound extends Data.TaggedError('AccountNotFound') {
  override get message() {
    return 'That Account no longer exists.';
  }
}
