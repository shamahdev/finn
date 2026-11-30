import { Data, Schema } from 'effect';

import { AccountColor, AccountIcon, AccountId } from '../account/account';
import { IsoDate } from '../exchange-rate/exchange-rate';
import { Currency, MinorUnits } from '../money/money';
import { TransactionId } from '../transaction/transaction';
import { UserId } from '../user/user';

export const DebtId = Schema.String.pipe(Schema.brand('DebtId'));
export type DebtId = typeof DebtId.Type;
export const InstallmentId = Schema.String.pipe(Schema.brand('InstallmentId'));
export type InstallmentId = typeof InstallmentId.Type;

export const Fee = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('percent'),
    basisPoints: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100_000 })),
  }),
  Schema.Struct({ kind: Schema.Literal('fixed'), amount: MinorUnits }),
]);

export const Lender = Schema.Union([
  Schema.Struct({ preset: Schema.String }),
  Schema.Struct({ name: Schema.String, icon: AccountIcon, color: AccountColor }),
]);
export type Lender = typeof Lender.Type;

export const Debt = Schema.Struct({
  id: DebtId,
  userId: UserId,
  lender: Lender,
  name: Schema.String,
  currency: Currency,
  principal: MinorUnits,
  monthlyRateBasisPoints: Schema.Int,
  adminFee: Fee,
  monthlyFee: MinorUnits,
  tenor: Schema.Int,
  dueDay: Schema.Int,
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
