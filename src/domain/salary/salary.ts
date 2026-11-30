import { Data, Schema } from 'effect';

import { AccountId } from '../account/account';
import { IsoDate } from '../exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../money/money';
import { addDays, fridayBeforeWeekend, occurrencesBetween } from '../schedule/recurrence';
import { Frequency } from '../subscription/subscription';
import { UserId } from '../user/user';

export const SalaryId = Schema.String.pipe(Schema.brand('SalaryId'));
export type SalaryId = typeof SalaryId.Type;

// `amount` is take-home pay, so a Salary has no tax.
export const Salary = Schema.Struct({
  id: SalaryId,
  userId: UserId,
  name: Schema.String,
  accountId: AccountId,
  currency: Currency,
  amount: MinorUnits,
  frequency: Frequency,
  start: IsoDate,
  end: Schema.NullOr(IsoDate),
  moveWeekendToFriday: Schema.Boolean,
  // The last scheduled date already posted, before any weekend move.
  postedThrough: IsoDate,
});
export type Salary = typeof Salary.Type;
export type NewSalary = Omit<Salary, 'id'>;

export type Payday = { readonly scheduledFor: string; readonly date: string };

// Paydays whose (moved) date falls from `from` to `to`. A weekend move takes
// at most 2 days, so scheduled dates up to 2 days past `to` are checked.
export const paydaysBetween = (
  salary: Pick<Salary, 'start' | 'frequency' | 'end' | 'moveWeekendToFriday'>,
  from: string,
  to: string,
): ReadonlyArray<Payday> =>
  occurrencesBetween(salary, addDays(from, -2), addDays(to, 2))
    .map((scheduledFor) => ({
      scheduledFor,
      date: salary.moveWeekendToFriday ? fridayBeforeWeekend(scheduledFor) : scheduledFor,
    }))
    .filter((payday) => payday.date >= from && payday.date <= to);

export class InvalidSalary extends Data.TaggedError('InvalidSalary')<{ readonly reason: string }> {
  override get message() {
    return this.reason;
  }
}

export class SalaryNotFound extends Data.TaggedError('SalaryNotFound') {
  override get message() {
    return 'That Salary no longer exists.';
  }
}
