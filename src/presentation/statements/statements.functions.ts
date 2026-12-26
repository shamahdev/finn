import { createServerFn } from '@tanstack/solid-start';
import { Schema } from 'effect';

import { importStatement, reviewStatement } from '../../application/statement/import-statement';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { MinorUnits } from '../../domain/money/money';
import { MAX_STATEMENT_ROWS } from '../../domain/statement/statement';
import { TransactionId, TransactionNote } from '../../domain/transaction/transaction';
import { requireUserId } from '../server/current-user';
import { runUseCase } from '../server/run-use-case';

const Key = Schema.NonEmptyString.check(Schema.isMaxLength(100));
const Row = { key: Key, date: IsoDate, amount: MinorUnits, description: TransactionNote };
const upToMax = Schema.isMaxLength(MAX_STATEMENT_ROWS);

const ReviewInput = Schema.Struct({
  accountId: AccountId,
  rows: Schema.Array(Schema.Struct(Row)).check(upToMax),
});
const Target = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('category'), categoryId: CategoryId }),
  Schema.Struct({ kind: Schema.Literal('transfer'), accountId: AccountId }),
]);
const ImportInput = Schema.Struct({
  accountId: AccountId,
  rows: Schema.Array(Schema.Struct({ ...Row, target: Target })).check(upToMax),
  linked: Schema.Array(Schema.Struct({ key: Key, transactionId: TransactionId })).check(upToMax),
  matchBalance: Schema.NullOr(Schema.Struct({ date: IsoDate, balance: MinorUnits })),
});

export const reviewStatementRows = createServerFn({ method: 'POST' })
  .validator((input: typeof ReviewInput.Encoded) => Schema.decodeUnknownSync(ReviewInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId('read');
    return runUseCase(reviewStatement(userId, data));
  });

export const importStatementRows = createServerFn({ method: 'POST' })
  .validator((input: typeof ImportInput.Encoded) => Schema.decodeUnknownSync(ImportInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(importStatement(userId, data));
  });
