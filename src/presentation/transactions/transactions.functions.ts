import { createServerFn } from '@tanstack/solid-start';
import { Effect, Option, Schema } from 'effect';

import { listAccounts } from '../../application/account/manage-accounts';
import { listCategories } from '../../application/category/manage-categories';
import { latestExchangeRate } from '../../application/exchange-rate/exchange-rates';
import { listTemplates } from '../../application/template/manage-templates';
import {
  adjustBalance,
  deleteTransaction,
  editTransaction,
  periodView,
  recentCategories,
  recordOnDates,
  recordTransaction,
} from '../../application/transaction/manage-transactions';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { MinorUnits } from '../../domain/money/money';
import { todayIn } from '../../domain/period/period';
import { TransactionId, TransactionNote } from '../../domain/transaction/transaction';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const timeZone = 'Asia/Jakarta';

const Common = { date: IsoDate, note: TransactionNote };
const Categorized = Schema.Struct({
  ...Common,
  kind: Schema.Literals(['expense', 'income']),
  accountId: AccountId,
  categoryId: CategoryId,
  amount: MinorUnits,
});
const Transfer = Schema.Struct({
  ...Common,
  kind: Schema.Literal('transfer'),
  accountId: AccountId,
  toAccountId: AccountId,
  amount: MinorUnits,
  toAmount: Schema.optional(MinorUnits),
  fee: MinorUnits,
});
const Adjustment = Schema.Struct({
  ...Common,
  kind: Schema.Literal('adjustment'),
  amount: MinorUnits,
});

const RecordInput = Schema.Union([Categorized, Transfer]);
const { date: _, ...undated } = Categorized.fields;
const RecordOnDatesInput = Schema.Struct({
  input: Schema.Struct(undated),
  dates: Schema.Array(IsoDate),
});
const EditInput = Schema.Struct({
  id: TransactionId,
  input: Schema.Union([Categorized, Transfer, Adjustment]),
});
const IdInput = Schema.Struct({ id: TransactionId });
const AdjustInput = Schema.Struct({ ...Common, accountId: AccountId, balance: MinorUnits });
const PeriodInput = Schema.Struct({
  period: Schema.optional(Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}$/))),
});

export const getTransactionsPage = createServerFn({ method: 'GET' })
  .validator((input: typeof PeriodInput.Encoded) => Schema.decodeUnknownSync(PeriodInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId('read');
    const today = todayIn(timeZone);
    const page = await runQuery(
      Effect.all(
        {
          view: periodView(userId, data.period, today),
          accounts: listAccounts(userId),
          categories: listCategories(userId),
          recentCategories: recentCategories(userId, today),
          templates: listTemplates(userId),
          rate: latestExchangeRate(),
        },
        { concurrency: 'unbounded' },
      ),
    );
    return { ...page, today, rate: Option.getOrNull(page.rate) };
  });

export const createTransaction = createServerFn({ method: 'POST' })
  .validator((input: typeof RecordInput.Encoded) => Schema.decodeUnknownSync(RecordInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(recordTransaction(userId, data).pipe(Effect.as(undefined)));
  });

export const createTransactionOnDates = createServerFn({ method: 'POST' })
  .validator((input: typeof RecordOnDatesInput.Encoded) =>
    Schema.decodeUnknownSync(RecordOnDatesInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(recordOnDates(userId, data.input, data.dates));
  });

export const updateTransaction = createServerFn({ method: 'POST' })
  .validator((input: typeof EditInput.Encoded) => Schema.decodeUnknownSync(EditInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(editTransaction(userId, data.id, data.input));
  });

export const removeTransaction = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteTransaction(userId, data.id));
  });

export const adjustAccountBalance = createServerFn({ method: 'POST' })
  .validator((input: typeof AdjustInput.Encoded) => Schema.decodeUnknownSync(AdjustInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(adjustBalance(userId, data).pipe(Effect.as(undefined)));
  });
