import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { DebtNotFound, InvalidDebt, isOverdue, remainingDebt } from '../../domain/debt/debt';
import type { DebtId, DebtWithInstallments, InstallmentId } from '../../domain/debt/debt';
import { debtTitle, installmentDueDates, lenderPreset } from '../../domain/debt/debt-terms';
import { groupByPayday } from '../../domain/debt/payday-groups';
import { convertAmount } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { paydaysBetween } from '../../domain/salary/salary';
import { addDays } from '../../domain/schedule/recurrence';
import type { UserId } from '../../domain/user/user';
import { findOwnedAccount, listAccounts } from '../account/manage-accounts';
import { findSystemCategory } from '../category/manage-categories';
import { ExchangeRateRepository } from '../exchange-rate/exchange-rate-ports';
import { SalaryRepository } from '../salary/salary-repository';
import { TransactionRepository } from '../transaction/transaction-repository';
import { UserSettingsRepository } from '../user-settings/user-settings-repository';
import { DebtRepository } from './debt-repository';

export type DebtInput = {
  readonly lender: { readonly preset: string };
  // What the Debt is for, such as "New phone".
  readonly label: string | null;
  readonly currency: Currency;
  // What each Installment costs, with interest and fees included.
  readonly amount: number;
  readonly start: string;
  readonly repayment:
    | { readonly kind: 'monthly'; readonly tenor: number; readonly dueDay: number }
    | { readonly kind: 'one-time'; readonly dueDate: string };
  // A cash loan: the Account it reached, and how much arrived there.
  readonly disbursement: { readonly accountId: AccountId; readonly amount: number } | null;
};

const invalid = (reason: string) => Effect.fail(new InvalidDebt({ reason }));

const usable = (account: { archived: boolean; name: string }) =>
  account.archived
    ? invalid(`${account.name} is archived. Restore it or choose another Account.`)
    : Effect.void;

// Converts between currencies at the rate in use on `date`.
const convertOn = Effect.fn('convertOn')(function* (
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
  if (Option.isNone(rate)) {
    return yield* invalid('Finn has no IDR/USD Exchange rate for that date yet.');
  }
  return convertAmount(amount, from, to, rate.value);
});

const scheduleOf = Effect.fn('scheduleOf')(function* (input: DebtInput) {
  const { repayment, start } = input;
  if (repayment.kind === 'one-time') {
    if (repayment.dueDate < start) {
      return yield* invalid('The due date cannot be before the date the Debt was taken on.');
    }
    return {
      tenor: 1,
      dueDay: Number(repayment.dueDate.slice(8)),
      dueDates: [repayment.dueDate],
    };
  }
  const { tenor, dueDay } = repayment;
  if (tenor < 1 || tenor > 120) {
    return yield* invalid('Use a tenor from 1 to 120 months.');
  }
  if (dueDay < 1 || dueDay > 31) {
    return yield* invalid('Use a due day from 1 to 31.');
  }
  return { tenor, dueDay, dueDates: installmentDueDates(start, dueDay, tenor) };
});

// Creating a Debt is not a Transaction (ADR 0001). Only the optional
// disbursement records an Income.
export const addDebt = Effect.fn('addDebt')(function* (userId: UserId, input: DebtInput) {
  const debts = yield* DebtRepository;
  const transactions = yield* TransactionRepository;

  const lender = lenderPreset(input.lender.preset);
  if (!lender) {
    return yield* invalid('Choose a Lender.');
  }
  if (input.amount <= 0) {
    return yield* invalid('Enter an amount above zero.');
  }
  const { tenor, dueDay, dueDates } = yield* scheduleOf(input);
  const { disbursement } = input;
  if (disbursement !== null && disbursement.amount <= 0) {
    return yield* invalid('Enter the amount you received.');
  }
  const account =
    disbursement === null ? null : yield* findOwnedAccount(userId, disbursement.accountId);
  if (account !== null) {
    yield* usable(account);
  }
  const received =
    account === null || disbursement === null
      ? 0
      : yield* convertOn(disbursement.amount, input.currency, account.currency, input.start);

  const created = yield* debts.add(
    {
      userId,
      lender: { preset: lender.id },
      name: lender.name,
      label: input.label?.trim() || null,
      currency: input.currency,
      tenor,
      dueDay,
      start: input.start,
      disbursedTo: account?.id ?? null,
    },
    dueDates.map((dueDate, index) => ({
      number: index + 1,
      dueDate,
      amount: input.amount,
      paidBy: null,
    })),
  );

  if (account !== null) {
    const category = yield* findSystemCategory(userId, 'Loan Disbursement', 'income');
    yield* transactions.add({
      kind: 'income',
      userId,
      date: input.start,
      note:
        created.label === null
          ? `Loan from ${created.name}`
          : `Loan from ${created.name} for ${created.label}`,
      accountId: account.id,
      amount: received,
      categoryId: category.id,
      transferId: null,
    });
  }
  return created;
});

// Records the payment as an Expense in "Debt Payment". Deleting that Expense
// marks the Installment unpaid again.
export const payInstallment = Effect.fn('payInstallment')(function* (
  userId: UserId,
  input: {
    readonly installmentId: InstallmentId;
    readonly accountId: AccountId;
    readonly date: string;
  },
) {
  const debts = yield* DebtRepository;
  const transactions = yield* TransactionRepository;
  const debt = yield* debts.findByInstallment(userId, input.installmentId);
  const installment = Option.isSome(debt)
    ? debt.value.installments.find((i) => i.id === input.installmentId)
    : undefined;
  if (Option.isNone(debt) || !installment) {
    return yield* Effect.fail(new DebtNotFound());
  }
  if (installment.paidBy !== null) {
    return yield* invalid('That Installment is already paid.');
  }
  const account = yield* findOwnedAccount(userId, input.accountId);
  yield* usable(account);
  const category = yield* findSystemCategory(userId, 'Debt Payment', 'expense');
  const payment = yield* transactions.add({
    kind: 'expense',
    userId,
    date: input.date,
    note:
      debt.value.tenor === 1
        ? `${debtTitle(debt.value)} repayment`
        : `${debtTitle(debt.value)} installment ${installment.number} of ${debt.value.tenor}`,
    accountId: account.id,
    amount: yield* convertOn(installment.amount, debt.value.currency, account.currency, input.date),
    categoryId: category.id,
    transferId: null,
  });
  yield* debts.markPaid(installment.id, payment.id);
});

// Payment Expenses stay, like any other Expense.
export const deleteDebt = Effect.fn('deleteDebt')(function* (userId: UserId, id: DebtId) {
  const debts = yield* DebtRepository;
  const debt = yield* debts.find(userId, id);
  if (Option.isNone(debt)) {
    return yield* Effect.fail(new DebtNotFound());
  }
  yield* debts.remove(debt.value);
});

export const computeNetWorth = (
  allAccounts: ReadonlyArray<{ readonly balance: number; readonly currency: Currency }>,
  allDebts: ReadonlyArray<DebtWithInstallments>,
  rate: Option.Option<{ readonly date: string; readonly idrPerUsd: number }>,
): number | null => {
  const toIdr = (amount: number, currency: Currency) =>
    currency === 'IDR'
      ? amount
      : Option.isSome(rate)
        ? convertAmount(amount, currency, 'IDR', rate.value)
        : null;
  let total: number | null = 0;
  for (const account of allAccounts) {
    const value = toIdr(account.balance, account.currency);
    total = total === null || value === null ? null : total + value;
  }
  for (const debt of allDebts) {
    const value = toIdr(remainingDebt(debt.installments), debt.currency);
    total = total === null || value === null ? null : total - value;
  }
  return total;
};

// Account Balances minus Remaining debt, in IDR. USD amounts use the latest
// Exchange rate; without one, Net worth is unknown (null).
export const netWorth = Effect.fn('netWorth')(function* (userId: UserId) {
  const debts = yield* DebtRepository;
  const rates = yield* ExchangeRateRepository;
  const [rate, allAccounts, allDebts] = yield* Effect.all(
    [rates.latest(), listAccounts(userId), debts.listFor(userId)],
    { concurrency: 'unbounded' },
  );
  return computeNetWorth(allAccounts, allDebts, rate);
});

export const debtsView = Effect.fn('debtsView')(function* (userId: UserId, today: string) {
  const debts = yield* DebtRepository;
  const salaries = yield* SalaryRepository;
  const settings = yield* UserSettingsRepository;
  const rates = yield* ExchangeRateRepository;
  const [all, allSalaries, userSettings, allAccounts, rate] = yield* Effect.all(
    [
      debts.listFor(userId),
      salaries.listFor(userId),
      settings.get(userId),
      listAccounts(userId),
      rates.latest(),
    ],
    { concurrency: 'unbounded' },
  );
  const currentNetWorth = computeNetWorth(allAccounts, all, rate);
  const unpaid = all.flatMap((debt) =>
    debt.installments
      .filter((i) => i.paidBy === null)
      .map((i) => ({
        ...i,
        debtName: debtTitle(debt),
        currency: debt.currency,
        overdue: isOverdue(i, today),
      })),
  );
  const dueDates = unpaid.map((i) => i.dueDate).sort();
  const first = dueDates[0];
  const last = dueDates.at(-1);
  const paydays =
    first && last
      ? allSalaries.flatMap((salary) =>
          paydaysBetween(salary, addDays(first, -400), last).map((payday) => payday.date),
        )
      : [];
  const { periodStartDay } = userSettings;
  return {
    debts: all.map((debt) => ({
      ...debt,
      remaining: remainingDebt(debt.installments),
      total: debt.installments.reduce((sum, i) => sum + i.amount, 0),
      overdue: debt.installments.filter((i) => isOverdue(i, today)).length,
    })),
    groups: groupByPayday(unpaid, paydays, periodStartDay),
    groupedBy: paydays.length > 0 ? ('payday' as const) : ('period' as const),
    netWorth: currentNetWorth,
  };
});
