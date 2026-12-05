import { Data, Schema } from 'effect';

import { UserId } from '../user/user';

export const CategoryKind = Schema.Literals(['expense', 'income']);
export type CategoryKind = typeof CategoryKind.Type;

export const CategoryId = Schema.String.pipe(Schema.brand('CategoryId'));
export type CategoryId = typeof CategoryId.Type;

export const CategoryName = Schema.Trim.check(
  Schema.isMinLength(1, { message: 'Enter a name.' }),
  Schema.isMaxLength(50, { message: 'Use at most 50 characters.' }),
);

export const NewCategory = Schema.Struct({
  userId: UserId,
  parentId: Schema.NullOr(CategoryId),
  name: Schema.NonEmptyString,
  kind: CategoryKind,
  system: Schema.Boolean,
});
export type NewCategory = typeof NewCategory.Type;

export const Category = Schema.Struct({
  id: CategoryId,
  userId: UserId,
  parentId: Schema.NullOr(CategoryId),
  name: Schema.NonEmptyString,
  kind: CategoryKind,
  system: Schema.Boolean,
  hidden: Schema.Boolean,
});
export type Category = typeof Category.Type;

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
  ...systemExpenseNames.map((name) => ({
    userId,
    parentId: null,
    name,
    kind: 'expense' as const,
    system: true,
  })),
  ...systemIncomeNames.map((name) => ({
    userId,
    parentId: null,
    name,
    kind: 'income' as const,
    system: true,
  })),
];

export class CategoryNotFound extends Data.TaggedError('CategoryNotFound') {
  override get message() {
    return 'That Category no longer exists.';
  }
}

export class SystemCategoryLocked extends Data.TaggedError('SystemCategoryLocked') {
  override get message() {
    return 'System categories cannot be renamed, moved, or deleted. You can hide them instead.';
  }
}

export class InvalidParentCategory extends Data.TaggedError('InvalidParentCategory') {
  override get message() {
    return 'Choose a top-level Category of the same kind.';
  }
}

export class CategoryHasSubcategories extends Data.TaggedError('CategoryHasSubcategories') {
  override get message() {
    return 'This Category still has Subcategories. Move or delete them first.';
  }
}

export class ReplacementRequired extends Data.TaggedError('ReplacementRequired')<{
  readonly transactionCount: number;
}> {
  override get message() {
    return 'Transactions or Subscriptions use this Category. Choose a Category to move them to.';
  }
}

export class InvalidReplacement extends Data.TaggedError('InvalidReplacement') {
  override get message() {
    return 'Choose another Category of the same kind.';
  }
}
