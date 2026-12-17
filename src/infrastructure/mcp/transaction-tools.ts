import { Effect, Option } from 'effect';

import { findOwnedAccount } from '../../application/account/manage-accounts';
import {
  deleteTransaction,
  editTransaction,
} from '../../application/transaction/manage-transactions';
import { TransactionRepository } from '../../application/transaction/transaction-repository';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { toMinorUnits } from '../../domain/money/amounts';
import {
  InvalidTransaction,
  TransactionId,
  TransactionNotFound,
} from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';

export type EditTransactionPatch = {
  readonly id: string;
  readonly accountId?: string | undefined;
  readonly categoryId?: string | undefined;
  readonly toAccountId?: string | undefined;
  readonly amount?: number | undefined;
  readonly toAmount?: number | undefined;
  readonly fee?: number | undefined;
  readonly date?: string | undefined;
  readonly note?: string | undefined;
};

const invalid = (reason: string) => Effect.fail(new InvalidTransaction({ reason }));

export const editMcpTransaction = Effect.fn('editMcpTransaction')(function* (
  userId: UserId,
  input: EditTransactionPatch,
) {
  const transactions = yield* TransactionRepository;
  const id = TransactionId.make(input.id);
  const existingOpt = yield* transactions.find(userId, id);
  if (Option.isNone(existingOpt)) {
    return yield* Effect.fail(new TransactionNotFound());
  }
  const existing = existingOpt.value;
  const date = input.date ?? existing.date;
  const note = input.note ?? existing.note;

  if (existing.kind === 'adjustment') {
    if (input.accountId !== undefined && input.accountId !== existing.accountId) {
      return yield* invalid('An Adjustment cannot change its Account.');
    }
    if (
      input.categoryId !== undefined ||
      input.toAccountId !== undefined ||
      input.toAmount !== undefined ||
      input.fee !== undefined
    ) {
      return yield* invalid('An Adjustment only supports amount, date, and note.');
    }
    const account = yield* findOwnedAccount(userId, existing.accountId);
    const amount =
      input.amount === undefined ? existing.amount : toMinorUnits(input.amount, account.currency);
    yield* editTransaction(userId, id, {
      kind: 'adjustment',
      amount,
      date,
      note,
    });
  } else if (existing.kind === 'transfer') {
    if (input.categoryId !== undefined) {
      return yield* invalid('A Transfer does not have a Category.');
    }
    const accountId =
      input.accountId !== undefined ? AccountId.make(input.accountId) : existing.accountId;
    const toAccountId =
      input.toAccountId !== undefined ? AccountId.make(input.toAccountId) : existing.toAccountId;
    const [sourceAccount, toAccount, existingFee] = yield* Effect.all([
      findOwnedAccount(userId, accountId),
      findOwnedAccount(userId, toAccountId),
      transactions.feeOf(existing),
    ]);

    if (accountId !== existing.accountId) {
      const prevSource = yield* findOwnedAccount(userId, existing.accountId);
      if (prevSource.currency !== sourceAccount.currency) {
        if (input.amount === undefined) {
          return yield* invalid(
            'Specify amount when changing the source Account to a different currency.',
          );
        }
        if (input.fee === undefined && Option.isSome(existingFee) && existingFee.value.amount > 0) {
          return yield* invalid(
            'Specify fee when changing the source Account to a different currency.',
          );
        }
      }
    }

    if (toAccountId !== existing.toAccountId && sourceAccount.currency !== toAccount.currency) {
      const prevDest = yield* findOwnedAccount(userId, existing.toAccountId);
      if (prevDest.currency !== toAccount.currency && input.toAmount === undefined) {
        return yield* invalid(
          'Specify toAmount when changing the destination Account to a different currency.',
        );
      }
    }

    const amount =
      input.amount !== undefined
        ? toMinorUnits(input.amount, sourceAccount.currency)
        : existing.amount;
    const toAmount =
      sourceAccount.currency === toAccount.currency
        ? undefined
        : input.toAmount !== undefined
          ? toMinorUnits(input.toAmount, toAccount.currency)
          : existing.toAmount;
    const fee =
      input.fee !== undefined
        ? toMinorUnits(input.fee, sourceAccount.currency)
        : Option.isSome(existingFee)
          ? existingFee.value.amount
          : 0;

    yield* editTransaction(userId, id, {
      kind: 'transfer',
      accountId,
      toAccountId,
      amount,
      toAmount,
      fee,
      date,
      note,
    });
  } else {
    if (
      input.toAccountId !== undefined ||
      input.toAmount !== undefined ||
      input.fee !== undefined
    ) {
      return yield* invalid('Only Transfers support toAccountId, toAmount, and fee.');
    }
    const accountId =
      input.accountId !== undefined ? AccountId.make(input.accountId) : existing.accountId;
    const account = yield* findOwnedAccount(userId, accountId);

    if (accountId !== existing.accountId && input.amount === undefined) {
      const prevAccount = yield* findOwnedAccount(userId, existing.accountId);
      if (prevAccount.currency !== account.currency) {
        return yield* invalid(
          'Specify amount when moving a Transaction to an Account with a different currency.',
        );
      }
    }

    const categoryId =
      input.categoryId !== undefined ? CategoryId.make(input.categoryId) : existing.categoryId;
    const amount =
      input.amount !== undefined ? toMinorUnits(input.amount, account.currency) : existing.amount;

    yield* editTransaction(userId, id, {
      kind: existing.kind,
      accountId,
      categoryId,
      amount,
      date,
      note,
    });
  }

  const updated = yield* transactions.find(userId, id);
  return yield* Option.match(updated, {
    onNone: () => Effect.fail(new TransactionNotFound()),
    onSome: Effect.succeed,
  });
});

export const deleteMcpTransaction = Effect.fn('deleteMcpTransaction')(function* (
  userId: UserId,
  id: string,
) {
  yield* deleteTransaction(userId, TransactionId.make(id));
  return { deleted: true as const, id };
});
