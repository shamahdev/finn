import { Data, Schema } from 'effect';

import { AccountId } from '../account/account';
import { CategoryId } from '../category/category';
import { MinorUnits } from '../money/money';
import { UserId } from '../user/user';

export const TemplateId = Schema.String.pipe(Schema.brand('TemplateId'));
export type TemplateId = typeof TemplateId.Type;

export const TemplateName = Schema.Trim.check(
  Schema.isMinLength(1, { message: 'Enter a name.' }),
  Schema.isMaxLength(50, { message: 'Use at most 50 characters.' }),
);

// `amount` is in the Account's currency.
export const Template = Schema.Struct({
  id: TemplateId,
  userId: UserId,
  name: Schema.String,
  kind: Schema.Literals(['expense', 'income']),
  accountId: AccountId,
  categoryId: CategoryId,
  amount: MinorUnits,
  note: Schema.String,
});
export type Template = typeof Template.Type;
export type NewTemplate = Omit<Template, 'id'>;

export class TemplateNotFound extends Data.TaggedError('TemplateNotFound') {
  override get message() {
    return 'That Template no longer exists.';
  }
}
