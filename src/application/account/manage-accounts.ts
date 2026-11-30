import { Effect, Option } from 'effect';

import { AccountNotFound } from '../../domain/account/account';
import { accountPreset } from '../../domain/account/account-presets';
import type {
  AccountColor,
  AccountIcon,
  AccountId,
  AccountPresetId,
  AccountWithBalance,
} from '../../domain/account/account';
import type { Currency } from '../../domain/money/money';
import type { UserId } from '../../domain/user/user';
import { AccountRepository } from './account-repository';

export type AccountLook =
  | { readonly preset: AccountPresetId }
  | { readonly name: string; readonly icon: AccountIcon; readonly color: AccountColor };

const findOwned = Effect.fn('findOwnedAccount')(function* (userId: UserId, id: AccountId) {
  const accounts = yield* AccountRepository;
  const found = yield* accounts.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new AccountNotFound()),
    onSome: Effect.succeed,
  });
});

const lookOf = (look: AccountLook) =>
  'preset' in look
    ? { preset: look.preset, ...accountPreset(look.preset) }
    : { preset: null, name: look.name, icon: look.icon, color: look.color };

export const listAccounts = Effect.fn('listAccounts')(function* (userId: UserId) {
  const accounts = yield* AccountRepository;
  const all = yield* accounts.listFor(userId);
  const totals = yield* accounts.transactionTotals(userId);
  return all.map((account): AccountWithBalance => ({
    ...account,
    balance: account.startingBalance + (totals.get(account.id) ?? 0),
  }));
});

export const addAccount = Effect.fn('addAccount')(function* (
  userId: UserId,
  input: {
    readonly look: AccountLook;
    readonly currency: Currency;
    readonly startingBalance: number;
  },
) {
  const accounts = yield* AccountRepository;
  return yield* accounts.add({
    userId,
    ...lookOf(input.look),
    currency: input.currency,
    startingBalance: input.startingBalance,
  });
});

export const editAccount = Effect.fn('editAccount')(function* (
  userId: UserId,
  id: AccountId,
  input: { readonly look: AccountLook; readonly startingBalance: number },
) {
  const accounts = yield* AccountRepository;
  const account = yield* findOwned(userId, id);
  yield* accounts.update({
    ...account,
    ...lookOf(input.look),
    startingBalance: input.startingBalance,
  });
});

export const restoreAccount = Effect.fn('restoreAccount')(function* (
  userId: UserId,
  id: AccountId,
) {
  const accounts = yield* AccountRepository;
  const account = yield* findOwned(userId, id);
  yield* accounts.update({ ...account, archived: false });
});

// Without its Transactions deleted, a removed Account becomes an Archived account.
export const removeAccount = Effect.fn('removeAccount')(function* (
  userId: UserId,
  id: AccountId,
  deleteTransactions: boolean,
) {
  const accounts = yield* AccountRepository;
  const account = yield* findOwned(userId, id);
  if (!deleteTransactions) {
    yield* accounts.update({ ...account, archived: true });
    return;
  }
  yield* accounts.removeTransactions(account);
  yield* accounts.remove(account);
});
