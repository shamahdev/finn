import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import {
  addAccount,
  editAccount,
  listAccounts,
  removeAccount,
  reorderAccounts,
  restoreAccount,
} from '../../application/account/manage-accounts';
import { getUserSettings } from '../../application/user-settings/manage-user-settings';
import {
  AccountColor,
  AccountIcon,
  AccountId,
  AccountLabel,
  AccountName,
  AccountNumber,
  AccountPresetId,
} from '../../domain/account/account';
import { Currency, MinorUnits } from '../../domain/money/money';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const Look = Schema.Union([
  Schema.Struct({ preset: AccountPresetId }),
  Schema.Struct({ name: AccountName, icon: AccountIcon, color: AccountColor }),
]);
const AddInput = Schema.Struct({
  look: Look,
  currency: Currency,
  startingBalance: MinorUnits,
  isDefaultExpense: Schema.optional(Schema.Boolean),
  isDefaultIncome: Schema.optional(Schema.Boolean),
  accountNumber: Schema.optional(Schema.NullOr(AccountNumber)),
  label: Schema.optional(Schema.NullOr(AccountLabel)),
});
const EditInput = Schema.Struct({
  id: AccountId,
  look: Look,
  startingBalance: MinorUnits,
  isDefaultExpense: Schema.optional(Schema.Boolean),
  isDefaultIncome: Schema.optional(Schema.Boolean),
  accountNumber: Schema.optional(Schema.NullOr(AccountNumber)),
  label: Schema.optional(Schema.NullOr(AccountLabel)),
});
const IdInput = Schema.Struct({ id: AccountId });
const RemoveInput = Schema.Struct({ id: AccountId, deleteTransactions: Schema.Boolean });
const ReorderInput = Schema.Struct({ orderedIds: Schema.Array(AccountId) });

export const getAccountsPage = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const { accounts, settings } = await runQuery(
    Effect.all({ accounts: listAccounts(userId), settings: getUserSettings(userId) }),
  );
  return { accounts, defaultCurrency: settings.currency };
});

export const createAccount = createServerFn({ method: 'POST' })
  .validator((input: typeof AddInput.Encoded) => Schema.decodeUnknownSync(AddInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addAccount(userId, data).pipe(Effect.as(undefined)));
  });

export const updateAccount = createServerFn({ method: 'POST' })
  .validator((input: typeof EditInput.Encoded) => Schema.decodeUnknownSync(EditInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(editAccount(userId, data.id, data));
  });

export const unarchiveAccount = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(restoreAccount(userId, data.id));
  });

export const deleteAccount = createServerFn({ method: 'POST' })
  .validator((input: typeof RemoveInput.Encoded) => Schema.decodeUnknownSync(RemoveInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(removeAccount(userId, data.id, data.deleteTransactions));
  });

export const saveAccountOrder = createServerFn({ method: 'POST' })
  .validator((input: typeof ReorderInput.Encoded) => Schema.decodeUnknownSync(ReorderInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(reorderAccounts(userId, data.orderedIds));
  });
