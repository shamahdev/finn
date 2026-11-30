import { Schema } from 'effect';

import { UserId } from '../user/user';

export const CategoryKind = Schema.Literals(['expense', 'income']);
export type CategoryKind = typeof CategoryKind.Type;

export const NewCategory = Schema.Struct({
  userId: UserId,
  name: Schema.NonEmptyString,
  kind: CategoryKind,
  system: Schema.Boolean,
});
export type NewCategory = typeof NewCategory.Type;

const systemExpenseNames = [
  'Food & Drinks',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Admin Fees',
  'Debt Payment',
  'Uncategorized',
];

const systemIncomeNames = ['Salary', 'Bonus', 'Gift', 'Loan Disbursement', 'Other'];

export const systemCategoriesFor = (userId: UserId): ReadonlyArray<NewCategory> => [
  ...systemExpenseNames.map((name) => ({ userId, name, kind: 'expense' as const, system: true })),
  ...systemIncomeNames.map((name) => ({ userId, name, kind: 'income' as const, system: true })),
];
