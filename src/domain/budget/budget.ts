import { Data, Schema } from 'effect';

import { CategoryId } from '../category/category';
import { Currency } from '../money/money';
import { UserId } from '../user/user';

export const BudgetEntryId = Schema.String.pipe(Schema.brand('BudgetEntryId'));
export type BudgetEntryId = typeof BudgetEntryId.Type;

export const PeriodKey = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Use YYYY-MM.' }),
);

export const BudgetName = Schema.Trim.check(
  Schema.isMinLength(1, { message: 'Enter a name.' }),
  Schema.isMaxLength(50, { message: 'Use at most 50 characters.' }),
);

export const NewBudgetEntry = Schema.Struct({
  userId: UserId,
  name: Schema.String,
  // Null for the Budget that covers all spending.
  categoryId: Schema.NullOr(CategoryId),
  effectiveFrom: PeriodKey,
  currency: Schema.NullOr(Currency),
  amount: Schema.NullOr(Schema.Int),
});
export type NewBudgetEntry = typeof NewBudgetEntry.Type;

export const BudgetEntry = Schema.Struct({
  id: BudgetEntryId,
  userId: UserId,
  name: Schema.String,
  // Null for the Budget that covers all spending.
  categoryId: Schema.NullOr(CategoryId),
  effectiveFrom: PeriodKey,
  currency: Schema.NullOr(Currency),
  amount: Schema.NullOr(Schema.Int),
});
export type BudgetEntry = typeof BudgetEntry.Type;

export class BudgetCategoryNotExpense extends Data.TaggedError('BudgetCategoryNotExpense') {
  override get message() {
    return 'Budgets can only be set on expense Categories.';
  }
}

export class PastPeriodReadOnly extends Data.TaggedError('PastPeriodReadOnly') {
  override get message() {
    return 'Past Periods are read-only. Change Budgets in the current or a future Period.';
  }
}

export class InvalidBudgetAmount extends Data.TaggedError('InvalidBudgetAmount') {
  override get message() {
    return 'Enter a positive amount.';
  }
}
