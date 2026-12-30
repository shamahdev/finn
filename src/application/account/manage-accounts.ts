import { Effect, Option } from 'effect';

import {
  AccountNotFound,
  DefaultCashAccountProtected,
  defaultCashAccountFor,
} from '../../domain/account/account';
import { accountPreset, isLastActiveCashAccount } from '../../domain/account/account-presets';
import type {
  AccountColor,
  AccountIcon,
  AccountId,
  AccountPresetId,
  AccountWithBalance,
} from '../../domain/account/account';
import type { Currency } from '../../domain/money/money';
import type { UserId } from '../../domain/user/user';
import { findSystemCategory } from '../category/manage-categories';
import { mergeUnpaidParts } from '../debt/merge-unpaid-parts';
import { TransactionRepository } from '../transaction/transaction-repository';
import { AccountRepository } from './account-repository';

export type AccountLook =
  | { readonly preset: AccountPresetId }
  | { readonly name: string; readonly icon: AccountIcon; readonly color: AccountColor };

export const findOwnedAccount = Effect.fn('findOwnedAccount')(function* (
  userId: UserId,
  id: AccountId,
) {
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

export const ensureCashAccount = Effect.fn('ensureCashAccount')(function* (userId: UserId) {
  const accounts = yield* AccountRepository;
  const all = yield* accounts.listFor(userId);
  if (all.some((a) => a.preset === 'cash' && !a.archived)) {
    return all;
  }
  const archivedCash = all.find((a) => a.preset === 'cash' && a.archived);
  if (archivedCash) {
    const restored = { ...archivedCash, archived: false };
    yield* accounts.update(restored);
    return all.map((a) => (a.id === restored.id ? restored : a));
  }
  yield* accounts.addIfAbsent(defaultCashAccountFor(userId));
  return yield* accounts.listFor(userId);
});

export const listAccounts = Effect.fn('listAccounts')(function* (userId: UserId) {
  const transactions = yield* TransactionRepository;
  const [all, totals] = yield* Effect.all(
    [ensureCashAccount(userId), transactions.totalsByAccount(userId)],
    { concurrency: 'unbounded' },
  );
  return all.map((account): AccountWithBalance => ({
    ...account,
    balance: account.startingBalance + (totals.get(account.id) ?? 0),
  }));
});

const optionalText = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
};

export const addAccount = Effect.fn('addAccount')(function* (
  userId: UserId,
  input: {
    readonly look: AccountLook;
    readonly currency: Currency;
    readonly startingBalance: number;
    readonly isDefaultExpense?: boolean;
    readonly isDefaultIncome?: boolean;
    readonly accountNumber?: string | null;
    readonly label?: string | null;
  },
) {
  const accounts = yield* AccountRepository;
  const isDefaultExpense = input.isDefaultExpense ?? false;
  const isDefaultIncome = input.isDefaultIncome ?? false;
  if (isDefaultExpense || isDefaultIncome) {
    yield* accounts.clearDefaults(userId, {
      expense: isDefaultExpense,
      income: isDefaultIncome,
    });
  }
  return yield* accounts.add({
    userId,
    ...lookOf(input.look),
    currency: input.currency,
    startingBalance: input.startingBalance,
    isDefaultExpense,
    isDefaultIncome,
    accountNumber: optionalText(input.accountNumber),
    label: optionalText(input.label),
  });
});

export const editAccount = Effect.fn('editAccount')(function* (
  userId: UserId,
  id: AccountId,
  input: {
    readonly look: AccountLook;
    readonly startingBalance: number;
    readonly isDefaultExpense?: boolean;
    readonly isDefaultIncome?: boolean;
    readonly accountNumber?: string | null;
    readonly label?: string | null;
  },
) {
  const accounts = yield* AccountRepository;
  const [account, all] = yield* Effect.all(
    [findOwnedAccount(userId, id), accounts.listFor(userId)],
    {
      concurrency: 'unbounded',
    },
  );
  const keepsCash = 'preset' in input.look && input.look.preset === 'cash';
  if (isLastActiveCashAccount(account, all) && !keepsCash) {
    return yield* Effect.fail(new DefaultCashAccountProtected());
  }
  const isDefaultExpense = input.isDefaultExpense ?? account.isDefaultExpense;
  const isDefaultIncome = input.isDefaultIncome ?? account.isDefaultIncome;
  const clearExpense = isDefaultExpense && !account.isDefaultExpense;
  const clearIncome = isDefaultIncome && !account.isDefaultIncome;
  if (clearExpense || clearIncome) {
    yield* accounts.clearDefaults(userId, {
      expense: clearExpense,
      income: clearIncome,
    });
  }
  yield* accounts.update({
    ...account,
    ...lookOf(input.look),
    startingBalance: input.startingBalance,
    isDefaultExpense,
    isDefaultIncome,
    accountNumber:
      input.accountNumber === undefined ? account.accountNumber : optionalText(input.accountNumber),
    label: input.label === undefined ? account.label : optionalText(input.label),
  });
});

export const restoreAccount = Effect.fn('restoreAccount')(function* (
  userId: UserId,
  id: AccountId,
) {
  const accounts = yield* AccountRepository;
  const account = yield* findOwnedAccount(userId, id);
  yield* accounts.update({ ...account, archived: false });
});

export const reorderAccounts = Effect.fn('reorderAccounts')(function* (
  userId: UserId,
  orderedIds: ReadonlyArray<AccountId>,
) {
  const accounts = yield* AccountRepository;
  const all = yield* accounts.listFor(userId);
  const ownedIds = new Set(all.map((account) => account.id));
  const seen = new Set<AccountId>();
  const nextOrder: Array<AccountId> = [];
  for (const id of orderedIds) {
    if (ownedIds.has(id) && !seen.has(id)) {
      seen.add(id);
      nextOrder.push(id);
    }
  }
  for (const account of all) {
    if (!seen.has(account.id)) {
      nextOrder.push(account.id);
    }
  }
  yield* accounts.reorder(userId, nextOrder);
});

// Without its Transactions deleted, a removed Account becomes an Archived account.
// With them deleted, each Transfer with another Account stays on that Account
// as an Expense or Income, so no other Balance changes.
export const removeAccount = Effect.fn('removeAccount')(function* (
  userId: UserId,
  id: AccountId,
  deleteTransactions: boolean,
) {
  const accounts = yield* AccountRepository;
  const transactions = yield* TransactionRepository;
  const [account, all] = yield* Effect.all(
    [findOwnedAccount(userId, id), accounts.listFor(userId)],
    {
      concurrency: 'unbounded',
    },
  );
  if (isLastActiveCashAccount(account, all)) {
    return yield* Effect.fail(new DefaultCashAccountProtected());
  }
  if (!deleteTransactions) {
    yield* accounts.update({
      ...account,
      archived: true,
      isDefaultExpense: false,
      isDefaultIncome: false,
    });
    return;
  }

  const uncategorized = yield* findSystemCategory(userId, 'Uncategorized', 'expense');
  const otherIncome = yield* findSystemCategory(userId, 'Other', 'income');
  for (const transaction of yield* transactions.listForAccount(account.id)) {
    if (transaction.kind !== 'transfer') {
      yield* transactions.remove(transaction);
      continue;
    }
    const sentFromRemoved = transaction.accountId === account.id;
    if (!sentFromRemoved) {
      const fee = yield* transactions.feeOf(transaction);
      if (Option.isSome(fee) && fee.value.kind === 'expense') {
        yield* transactions.update({ ...fee.value, transferId: null });
      }
    }
    yield* transactions.update(
      sentFromRemoved
        ? {
            ...transaction,
            kind: 'income',
            accountId: transaction.toAccountId,
            amount: transaction.toAmount,
            categoryId: otherIncome.id,
            transferId: null,
            generated: false,
          }
        : {
            ...transaction,
            kind: 'expense',
            categoryId: uncategorized.id,
            transferId: null,
            generated: false,
          },
    );
  }
  yield* mergeUnpaidParts(userId);
  yield* accounts.remove(account);
});
