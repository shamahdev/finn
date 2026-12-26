import { Data, Schema } from 'effect';

import { AccountId } from '../account/account';
import { IsoDate } from '../exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../money/money';
import { TransactionId } from '../transaction/transaction';
import { UserId } from '../user/user';

export const DebtId = Schema.String.pipe(Schema.brand('DebtId'));
export type DebtId = typeof DebtId.Type;
export const InstallmentId = Schema.String.pipe(Schema.brand('InstallmentId'));
export type InstallmentId = typeof InstallmentId.Type;

export const Lender = Schema.Struct({ preset: Schema.String });
export type Lender = typeof Lender.Type;

export const Debt = Schema.Struct({
  id: DebtId,
  userId: UserId,
  lender: Lender,
  // The Lender's name when the Debt was added.
  name: Schema.String,
  // What the Debt is for.
  label: Schema.NullOr(Schema.String),
  currency: Currency,
  tenor: Schema.Int,
  dueDay: Schema.Int,
  // The least a credit card asks for each month, as a percent of what is owed.
  // Only a Debt repaid once has it.
  minimumPercent: Schema.NullOr(Schema.Int),
  start: IsoDate,
  disbursedTo: Schema.NullOr(AccountId),
});
export type Debt = typeof Debt.Type;
export type NewDebt = Omit<Debt, 'id'>;

export const Installment = Schema.Struct({
  id: InstallmentId,
  debtId: DebtId,
  number: Schema.Int,
  dueDate: IsoDate,
  amount: MinorUnits,
  // The "Debt Payment" Expense that paid it. Deleting that Expense clears it.
  paidBy: Schema.NullOr(TransactionId),
});
export type Installment = typeof Installment.Type;
export type NewInstallment = Omit<Installment, 'id' | 'debtId'>;

export type DebtWithInstallments = Debt & { readonly installments: ReadonlyArray<Installment> };

// What is still owed: the unpaid Installments (GLOSSARY: Remaining debt).
export const remainingDebt = (installments: ReadonlyArray<Installment>) =>
  installments.reduce((sum, i) => (i.paidBy === null ? sum + i.amount : sum), 0);

export const isOverdue = (installment: Installment, today: string) =>
  installment.paidBy === null && installment.dueDate < today;

export class DebtNotFound extends Data.TaggedError('DebtNotFound') {
  override get message() {
    return 'That Debt no longer exists.';
  }
}

export class InvalidDebt extends Data.TaggedError('InvalidDebt')<{ readonly reason: string }> {
  override get message() {
    return this.reason;
  }
}
