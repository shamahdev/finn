import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import {
  addTemplate,
  deleteTemplate,
  editTemplate,
} from '../../application/template/manage-templates';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { MinorUnits } from '../../domain/money/money';
import { TemplateId, TemplateName } from '../../domain/template/template';
import { TransactionNote } from '../../domain/transaction/transaction';
import { requireUserId } from '../server/current-user';
import { runUseCase } from '../server/run-use-case';

const TemplateInput = Schema.Struct({
  name: TemplateName,
  kind: Schema.Literals(['expense', 'income']),
  accountId: AccountId,
  categoryId: CategoryId,
  amount: MinorUnits,
  note: TransactionNote,
});
const EditInput = Schema.Struct({ id: TemplateId, input: TemplateInput });
const IdInput = Schema.Struct({ id: TemplateId });

export const createTemplate = createServerFn({ method: 'POST' })
  .validator((input: typeof TemplateInput.Encoded) =>
    Schema.decodeUnknownSync(TemplateInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(addTemplate(userId, data).pipe(Effect.as(undefined)));
  });

export const updateTemplate = createServerFn({ method: 'POST' })
  .validator((input: typeof EditInput.Encoded) => Schema.decodeUnknownSync(EditInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(editTemplate(userId, data.id, data.input));
  });

export const removeTemplate = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(deleteTemplate(userId, data.id));
  });
