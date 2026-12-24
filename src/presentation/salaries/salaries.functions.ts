import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { listAccounts } from '../../application/account/manage-accounts';
import {
  addSalary,
  deleteSalary,
  editSalary,
  listSalaries,
  paySalaryEarly,
} from '../../application/salary/manage-salaries';
import { AccountId } from '../../domain/account/account';
import { IsoDate } from '../../domain/exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../../domain/money/money';
import { todayIn } from '../../domain/period/period';
import { SalaryId } from '../../domain/salary/salary';
import { Frequency, ScheduleName } from '../../domain/subscription/subscription';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const timeZone = 'Asia/Jakarta';

const SalaryInput = Schema.Struct({
  name: ScheduleName,
  accountId: AccountId,
  currency: Currency,
  amount: MinorUnits,
  frequency: Frequency,
  start: IsoDate,
  end: Schema.NullOr(IsoDate),
  moveWeekendToFriday: Schema.Boolean,
});
const EditInput = Schema.Struct({ id: SalaryId, input: SalaryInput });
const PayEarlyInput = Schema.Struct({ id: SalaryId, amount: MinorUnits });
const IdInput = Schema.Struct({ id: SalaryId });

export const getSalariesPage = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const page = await runQuery(
    Effect.all(
      { salaries: listSalaries(userId), accounts: listAccounts(userId) },
      { concurrency: 'unbounded' },
    ),
  );
  return { ...page, today: todayIn(timeZone) };
});

export const createSalary = createServerFn({ method: 'POST' })
  .validator((input: typeof SalaryInput.Encoded) => Schema.decodeUnknownSync(SalaryInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addSalary(userId, data, todayIn(timeZone)).pipe(Effect.as(undefined)));
  });

export const updateSalary = createServerFn({ method: 'POST' })
  .validator((input: typeof EditInput.Encoded) => Schema.decodeUnknownSync(EditInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(editSalary(userId, data.id, data.input, todayIn(timeZone)));
  });

export const paySalaryNow = createServerFn({ method: 'POST' })
  .validator((input: typeof PayEarlyInput.Encoded) =>
    Schema.decodeUnknownSync(PayEarlyInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(
      paySalaryEarly(userId, data.id, data.amount, todayIn(timeZone)).pipe(Effect.as(undefined)),
    );
  });

export const removeSalary = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteSalary(userId, data.id));
  });
