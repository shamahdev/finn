import { Effect, Option } from 'effect';

import type { AccountId } from '../../domain/account/account';
import { DebtNotFound, InvalidDebt, isOverdue, remainingDebt } from '../../domain/debt/debt';
import type {
  DebtId,
  DebtWithInstallments,
  InstallmentId,
  NewInstallment,
} from '../../domain/debt/debt';
import {
  afterPayment,
  debtTitle,
  installmentAmount,
  installmentDueDates,
  lenderPreset,
  minimumDue,
  restDueDate,
  takesPartPayments,
} from '../../domain/debt/debt-terms';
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
    | {
        readonly kind: 'one-time';
        readonly dueDate: string;
        // A credit card's Minimum payment, as a percent of what is owed.
        readonly minimumPercent: number | null;
      };
  // A cash loan: the Account it reached, and how much arrived there.
  readonly disbursement: { readonly accountId: AccountId; readonly amount: number } | null;
};

// The disbursement is already an Income, so an edit leaves it alone.
export type DebtEdit = Omit<DebtInput, 'disbursement'>;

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

const scheduleOf = Effect.fn('scheduleOf')(function* (input: DebtEdit) {
  const { repayment, start } = input;
  if (repayment.kind === 'one-time') {
    if (repayment.dueDate < start) {
      return yield* invalid('The due date cannot be before the date the Debt was taken on.');
    }
    const { minimumPercent } = repayment;
    if (minimumPercent !== null && (minimumPercent < 1 || minimumPercent > 100)) {
      return yield* invalid('Use a minimum payment from 1 to 100 percent.');
    }
    return {
      tenor: 1,
      minimumPercent,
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
  return {
    tenor,
    minimumPercent: null,
    dueDay,
    dueDates: installmentDueDates(start, dueDay, tenor),
  };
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
  const { tenor, dueDay, minimumPercent, dueDates } = yield* scheduleOf(input);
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
      minimumPercent,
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
      generated: true,
    });
  }
  return created;
});

// Paid Installments stay as recorded; the edit rebuilds the unpaid ones. For a
// Debt repaid once, `amount` is what is left to pay, so a credit card's next
// statement is entered here too.
export const editDebt = Effect.fn('editDebt')(function* (
  userId: UserId,
  id: DebtId,
  input: DebtEdit,
) {
  const debts = yield* DebtRepository;
  const found = yield* debts.find(userId, id);
  if (Option.isNone(found)) {
    return yield* Effect.fail(new DebtNotFound());
  }
  const debt = found.value;
  const lender = lenderPreset(input.lender.preset);
  if (!lender) {
    return yield* invalid('Choose a Lender.');
  }
  const paid = debt.installments.filter((i) => i.paidBy !== null);
  const lastPaid = Math.max(0, ...paid.map((i) => i.number));
  const oneTime = input.repayment.kind === 'one-time';
  if (paid.length > 0 && input.currency !== debt.currency) {
    return yield* invalid('A Debt with payments cannot change its currency.');
  }
  if (paid.length > 0 && oneTime !== takesPartPayments(debt)) {
    return yield* invalid('A Debt with payments cannot switch between monthly and one time.');
  }
  if (input.amount < 0 || (input.amount === 0 && !(oneTime && paid.length > 0))) {
    return yield* invalid('Enter an amount above zero.');
  }
  const { tenor, dueDay, minimumPercent, dueDates } = yield* scheduleOf(input);
  if (!oneTime && tenor < lastPaid) {
    return yield* invalid(`Installment ${lastPaid} is already paid, so use at least that many.`);
  }

  // Installments added before Finn asked for one amount can differ from each
  // other. They keep their amounts unless the User changes it.
  const amounts = new Map(debt.installments.map((i) => [i.number, i.amount]));
  const sameAmount = input.amount === installmentAmount(debt);
  const paidNumbers = new Set(paid.map((i) => i.number));
  const unpaid: ReadonlyArray<NewInstallment> = oneTime
    ? input.amount === 0
      ? []
      : [
          {
            number: lastPaid + 1,
            dueDate: restDueDate(
              { minimumPercent, dueDay },
              paid,
              input.amount,
              dueDates[0] ?? input.start,
            ),
            amount: input.amount,
            paidBy: null,
          },
        ]
    : dueDates.flatMap((dueDate, index) => {
        const number = index + 1;
        const amount = (sameAmount ? amounts.get(number) : undefined) ?? input.amount;
        return paidNumbers.has(number) ? [] : [{ number, dueDate, amount, paidBy: null }];
      });

  yield* debts.update(
    {
      ...debt,
      lender: { preset: lender.id },
      // A Debt from a Lender that Finn no longer lists keeps its old name.
      name: lender.id === debt.lender.preset ? debt.name : lender.name,
      label: input.label?.trim() || null,
      currency: input.currency,
      tenor,
      dueDay,
      minimumPercent,
      start: input.start,
    },
    unpaid,
  );
});

// Records the payment as an Expense in "Debt Payment". Deleting that Expense
// marks the Installment unpaid again. A payment below the full amount splits
// the Installment of a Debt repaid once (ADR 0008).
export const payInstallment = Effect.fn('payInstallment')(function* (
  userId: UserId,
  input: {
    readonly installmentId: InstallmentId;
    readonly accountId: AccountId;
    readonly date: string;
    // In the Debt's currency. Pays the whole Installment when left out.
    readonly amount?: number | undefined;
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
  const amount = input.amount ?? installment.amount;
  if (amount <= 0) {
    return yield* invalid('Enter an amount above zero.');
  }
  if (amount > installment.amount) {
    return yield* invalid('That is more than what is left to pay.');
  }
  if (amount < installment.amount && !takesPartPayments(debt.value)) {
    return yield* invalid('Pay a monthly Installment in full.');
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
    amount: yield* convertOn(amount, debt.value.currency, account.currency, input.date),
    categoryId: category.id,
    transferId: null,
    generated: true,
  });
  if (amount === installment.amount) {
    yield* debts.markPaid(installment.id, payment.id);
    return;
  }
  const { rest, dueDate } = afterPayment(debt.value, installment, amount);
  const { number } = installment;
  yield* debts.update(debt.value, [
    { number, dueDate: installment.dueDate, amount, paidBy: payment.id },
    {
      number: Math.max(...debt.value.installments.map((i) => i.number)) + 1,
      dueDate,
      amount: rest,
      paidBy: null,
    },
  ]);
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
        // What has to be paid by the due date: less than `amount` on a credit card.
        minimum: minimumDue(debt, i.dueDate) ?? i.amount,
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
