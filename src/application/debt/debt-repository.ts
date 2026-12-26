import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type {
  Debt,
  DebtId,
  DebtWithInstallments,
  InstallmentId,
  NewDebt,
  NewInstallment,
} from '../../domain/debt/debt';
import type { TransactionId } from '../../domain/transaction/transaction';
import type { UserId } from '../../domain/user/user';

export class DebtRepository extends Context.Service<
  DebtRepository,
  {
    readonly add: (
      debt: NewDebt,
      installments: ReadonlyArray<NewInstallment>,
    ) => Effect.Effect<DebtWithInstallments>;
    // Saves the Debt's terms and swaps its unpaid Installments for `installments`.
    // Paid ones stay.
    readonly update: (
      debt: Debt,
      installments: ReadonlyArray<NewInstallment>,
    ) => Effect.Effect<void>;
    readonly remove: (debt: DebtWithInstallments) => Effect.Effect<void>;
    readonly find: (
      userId: UserId,
      id: DebtId,
    ) => Effect.Effect<Option.Option<DebtWithInstallments>>;
    readonly findByInstallment: (
      userId: UserId,
      id: InstallmentId,
    ) => Effect.Effect<Option.Option<DebtWithInstallments>>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<DebtWithInstallments>>;
    readonly markPaid: (id: InstallmentId, by: TransactionId) => Effect.Effect<void>;
  }
>()('DebtRepository') {}
