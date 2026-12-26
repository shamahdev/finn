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

const monthOf = (date: string) => date.slice(0, 7);

// The Incomes this Salary posted with a date from `from` to `to`.
const postingsBetween = Effect.fn('salaryPostingsBetween')(function* (
  salary: Salary,
  from: string,
  to: string,
) {
  const transactions = yield* TransactionRepository;
  return (yield* transactions.listBetween(salary.userId, from, to)).flatMap((t) =>
    t.kind === 'income' && t.posting?.source === 'salary' && t.posting.sourceId === salary.id
      ? [{ date: t.date, scheduledFor: t.posting.scheduledFor }]
      : [],
  );
});

// Take-home pay in the Account's currency, or null without an Exchange rate.
const convertPay = Effect.fn('convertPay')(function* (
  amount: number,
  from: Currency,
  to: Currency,
  date: string,
) {
  if (from === to) {
    return amount;
  }
  const rates = yield* ExchangeRateRepository;
  const rate = yield* rates.onOrBefore(date);
  return Option.isNone(rate) ? null : convertAmount(amount, from, to, rate.value);
});

// Posts an Income in "Salary" for each Payday from the last posted one up to
// `today`, with the same catch-up and conversion rules as Subscriptions. A
// monthly or yearly Salary skips a month it has already paid, which happens
// when the schedule moves after a payment.
const postDue = Effect.fn('postDueSalary')(function* (salary: Salary, today: string) {
  const accounts = yield* AccountRepository;
  const transactions = yield* TransactionRepository;
  const salaries = yield* SalaryRepository;

  const due = paydaysBetween(salary, addDays(salary.postedThrough, -2), today).filter(
    (payday) => payday.scheduledFor > salary.postedThrough,
  );
  const [first] = due;
  if (!first) {
    return;
  }
  const account = yield* accounts.find(salary.userId, salary.accountId);
  if (Option.isNone(account)) {
    return;
  }
  const category = yield* findSystemCategory(salary.userId, 'Salary', 'income');
  const oncePerMonth = salary.frequency.unit === 'month' || salary.frequency.unit === 'year';
  const paidMonths = new Set(
    oncePerMonth
      ? (yield* postingsBetween(salary, addDays(first.date, -62), today)).map((posting) =>
          monthOf(posting.scheduledFor),
        )
      : [],
  );
  let postedThrough = salary.postedThrough;
  for (const payday of due) {
    if (paidMonths.has(monthOf(payday.scheduledFor))) {
      postedThrough = payday.scheduledFor;
      continue;
    }
    const amount = yield* convertPay(
      salary.amount,
      salary.currency,
      account.value.currency,
      payday.date,
    );
    if (amount === null) {
      yield* Effect.logError(`No Exchange rate on ${payday.date} to post ${salary.name}.`);
      break;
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
      generated: true,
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

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

// The Payday an early payment stands in for: this month's, or the next one
// when this month has none.
const paydayToReplace = (salary: Salary, monthStart: string, monthEnd: string, today: string) => {
  const thisMonth = paydaysBetween(salary, monthStart, monthEnd);
  return thisMonth.find((payday) => payday.date >= today) ?? thisMonth.at(-1) ?? nextPayday(salary);
};

// Records today's Income for a Salary ahead of its Payday, for any amount in
// the Salary's currency. The Payday it replaces is not posted again.
export const paySalaryEarly = Effect.fn('paySalaryEarly')(function* (
  userId: UserId,
  id: SalaryId,
  amount: number,
  today: string,
) {
  const salaries = yield* SalaryRepository;
  const transactions = yield* TransactionRepository;
  const salary = yield* findOwned(userId, id);
  if (amount <= 0) {
    return yield* invalid('Enter an amount above zero.');
  }
  const account = yield* findOwnedAccount(userId, salary.accountId);
  if (account.archived) {
    return yield* invalid(`${account.name} is archived. Restore it or choose another Account.`);
  }
  const monthStart = `${monthOf(today)}-01`;
  const monthEnd = addDays(`${monthOf(addDays(monthStart, 31))}-01`, -1);
  const payday = paydayToReplace(salary, monthStart, monthEnd, today);
  if (payday === null) {
    return yield* invalid(`${salary.name} has no Payday left to pay early.`);
  }
  const paid = (yield* postingsBetween(salary, addDays(monthStart, -62), monthEnd)).find(
    (posting) =>
      monthOf(posting.date) === monthOf(today) ||
      monthOf(posting.scheduledFor) === monthOf(payday.scheduledFor),
  );
  if (paid) {
    return yield* invalid(
      `${salary.name} was already paid on ${longDate(paid.date)}. A Salary can be paid once a month.`,
    );
  }
  const received = yield* convertPay(amount, salary.currency, account.currency, today);
  if (received === null) {
    return yield* invalid('Finn has no IDR/USD Exchange rate for today yet.');
  }
  const category = yield* findSystemCategory(userId, 'Salary', 'income');
  const added = yield* transactions.addPosting({
    kind: 'income',
    userId,
    date: today,
    note: salary.name,
    accountId: account.id,
    amount: received,
    categoryId: category.id,
    transferId: null,
    generated: true,
    posting: { source: 'salary', sourceId: salary.id, scheduledFor: payday.scheduledFor },
  });
  if (!added) {
    return yield* invalid(`${salary.name} was already paid for ${longDate(payday.date)}.`);
  }
  if (payday.scheduledFor > salary.postedThrough) {
    yield* salaries.update({ ...salary, postedThrough: payday.scheduledFor });
  }
  return { date: today, amount: received, replacesPayday: payday.date };
});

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
