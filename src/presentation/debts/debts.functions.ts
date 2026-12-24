import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { addDebt, deleteDebt, payInstallment } from '../../application/debt/manage-debts';
import { AccountColor, AccountIcon, AccountId } from '../../domain/account/account';
import { DebtId, Fee, InstallmentId } from '../../domain/debt/debt';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../../domain/money/money';
import { requireUserId } from '../server/current-user';
import { runUseCase } from '../server/run-use-case';

const DebtInput = Schema.Struct({
  lender: Schema.Union([
    Schema.Struct({ preset: Schema.String }),
    Schema.Struct({ name: Schema.String, icon: AccountIcon, color: AccountColor }),
  ]),
  currency: Currency,
  principal: MinorUnits,
  monthlyRateBasisPoints: Schema.Int,
  adminFee: Fee,
  monthlyFee: MinorUnits,
  tenor: Schema.Int,
  dueDay: Schema.Int,
  start: IsoDate,
  installment: Schema.NullOr(MinorUnits),
  disbursedTo: Schema.NullOr(AccountId),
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
