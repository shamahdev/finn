import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { convertAmount } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { InvalidSalary, SalaryNotFound, paydaysBetween } from '../../domain/salary/salary';
import type { Salary, SalaryId } from '../../domain/salary/salary';
import { addDays } from '../../domain/schedule/recurrence';
import type { Frequency } from '../../domain/schedule/recurrence';
import type { UserId } from '../../domain/user/user';
import { AccountRepository } from '../account/account-repository';
import { findOwnedAccount } from '../account/manage-accounts';
import { findSystemCategory } from '../category/manage-categories';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { TransactionRepository } from '../transaction/transaction-repository';
import { SalaryRepository } from './salary-repository';

export type SalaryInput = {
  readonly name: string;
  readonly accountId: AccountId;
  readonly currency: Currency;
  readonly amount: number;
  readonly frequency: Frequency;
  readonly start: string;
  readonly end: string | null;
  readonly moveWeekendToFriday: boolean;
};

const invalid = (reason: string) => Effect.fail(new InvalidSalary({ reason }));

const findOwned = Effect.fn('findOwnedSalary')(function* (userId: UserId, id: SalaryId) {
  const salaries = yield* SalaryRepository;
  const found = yield* salaries.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new SalaryNotFound()),
    onSome: Effect.succeed,
  });
});

const validate = Effect.fn('validateSalary')(function* (userId: UserId, input: SalaryInput) {
  const account = yield* findOwnedAccount(userId, input.accountId);
  if (account.archived) {
    return yield* invalid(`${account.name} is archived. Restore it or choose another Account.`);
  }
  if (input.amount <= 0) {
    return yield* invalid('Enter an amount above zero.');
  }
  if (input.end !== null && input.end < input.start) {
    return yield* invalid('The end date cannot be before the first Payday.');
  }
});

// Posts an Income in "Salary" for each Payday from the last posted one up to
// `today`, with the same catch-up and conversion rules as Subscriptions.
const postDue = Effect.fn('postDueSalary')(function* (salary: Salary, today: string) {
  const accounts = yield* AccountRepository;
  const rates = yield* ExchangeRateRepository;
  const transactions = yield* TransactionRepository;
  const salaries = yield* SalaryRepository;

  const account = yield* accounts.find(salary.userId, salary.accountId);
  if (Option.isNone(account)) {
    return;
  }
  const category = yield* findSystemCategory(salary.userId, 'Salary', 'income');
  let postedThrough = salary.postedThrough;
  for (const payday of paydaysBetween(salary, addDays(salary.postedThrough, -2), today)) {
    if (payday.scheduledFor <= salary.postedThrough) {
      continue;
    }
    let amount = salary.amount;
    if (salary.currency !== account.value.currency) {
      const rate = yield* rates.onOrBefore(payday.date);
      if (Option.isNone(rate)) {
        yield* Effect.logError(`No Exchange rate on ${payday.date} to post ${salary.name}.`);
        break;
      }
      amount = convertAmount(salary.amount, salary.currency, account.value.currency, rate.value);
    }
    yield* transactions.addPosting({
      kind: 'income',
      userId: salary.userId,
      date: payday.date,
      note: salary.name,
      accountId: salary.accountId,
      amount,
      categoryId: category.id,
      transferId: null,
      posting: { source: 'salary', sourceId: salary.id, scheduledFor: payday.scheduledFor },
    });
    postedThrough = payday.scheduledFor;
  }
  if (postedThrough !== salary.postedThrough) {
    yield* salaries.update({ ...salary, postedThrough });
  }
});

const CRON_CONCURRENCY = 4;

// Run by the daily Cron Trigger for every User with bounded concurrency and per-item isolation.
export const postDueSalaries = Effect.fn('postDueSalaries')(function* (today: string) {
  const salaries = yield* SalaryRepository;
  const due = yield* salaries.listDue(addDays(today, 2));
  yield* Effect.forEach(
    due,
    (salary) =>
      postDue(salary, today).pipe(
        Effect.catchCause((cause) =>
          Effect.logError(`Failed posting salary ${salary.id}: ${String(cause)}`),
        ),
      ),
    { concurrency: CRON_CONCURRENCY },
  );
});

export const nextPayday = (salary: Salary) =>
  paydaysBetween(
    salary,
    addDays(salary.postedThrough, -2),
    addDays(salary.postedThrough, 366 * salary.frequency.every + 2),
  ).find((payday) => payday.scheduledFor > salary.postedThrough) ?? null;

export const listSalaries = Effect.fn('listSalaries')(function* (userId: UserId) {
  const salaries = yield* SalaryRepository;
  return (yield* salaries.listFor(userId)).map((salary) => ({
    ...salary,
    nextPayday: nextPayday(salary),
  }));
});

// Like a Subscription, a new Salary posts from today on, without back-filling.
export const addSalary = Effect.fn('addSalary')(function* (
  userId: UserId,
  input: SalaryInput,
  today: string,
) {
  const salaries = yield* SalaryRepository;
  yield* validate(userId, input);
  const dayBeforeStart = addDays(input.start, -1);
  const yesterday = addDays(today, -1);
  const salary = yield* salaries.add({
    ...input,
    userId,
    postedThrough: dayBeforeStart > yesterday ? dayBeforeStart : yesterday,
  });
  yield* postDue(salary, today);
  return salary;
});

// Changes later Paydays only. Incomes already posted keep their dates and amounts.
export const editSalary = Effect.fn('editSalary')(function* (
  userId: UserId,
  id: SalaryId,
  input: SalaryInput,
  today: string,
) {
  const salaries = yield* SalaryRepository;
  const existing = yield* findOwned(userId, id);
  yield* validate(userId, input);
  const updated = { ...existing, ...input };
  yield* salaries.update(updated);
  yield* postDue(updated, today);
});

export const deleteSalary = Effect.fn('deleteSalary')(function* (userId: UserId, id: SalaryId) {
  const salaries = yield* SalaryRepository;
  yield* salaries.remove(yield* findOwned(userId, id));
});
