import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { addDebt, deleteDebt, payInstallment } from '../../application/debt/manage-debts';
import { AccountId } from '../../domain/account/account';
import { DebtId, InstallmentId, Lender } from '../../domain/debt/debt';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../../domain/money/money';
import { requireUserId } from '../server/current-user';
import { runUseCase } from '../server/run-use-case';

const DebtInput = Schema.Struct({
  lender: Lender,
  label: Schema.NullOr(Schema.String.check(Schema.isMaxLength(80))),
  currency: Currency,
  amount: MinorUnits,
  start: IsoDate,
  repayment: Schema.Union([
    Schema.Struct({ kind: Schema.Literal('monthly'), tenor: Schema.Int, dueDay: Schema.Int }),
    Schema.Struct({ kind: Schema.Literal('one-time'), dueDate: IsoDate }),
  ]),
  disbursement: Schema.NullOr(Schema.Struct({ accountId: AccountId, amount: MinorUnits })),
});
const PayInput = Schema.Struct({
  installmentId: InstallmentId,
  accountId: AccountId,
  date: IsoDate,
});
const IdInput = Schema.Struct({ id: DebtId });

export const createDebt = createServerFn({ method: 'POST' })
  .validator((input: typeof DebtInput.Encoded) => Schema.decodeUnknownSync(DebtInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addDebt(userId, data).pipe(Effect.as(undefined)));
  });

export const payDebtInstallment = createServerFn({ method: 'POST' })
  .validator((input: typeof PayInput.Encoded) => Schema.decodeUnknownSync(PayInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(payInstallment(userId, data));
  });

export const removeDebt = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteDebt(userId, data.id));
  });
