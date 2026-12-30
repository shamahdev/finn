import { Effect, Option } from 'effect';

import type { NewTemplate, TemplateId } from '../../domain/template/template';
import { TemplateNotFound } from '../../domain/template/template';
import type { UserId } from '../../domain/user/user';
import { checkCategorized, recordOnDates } from '../transaction/manage-transactions';
import { TemplateRepository } from './template-repository';

export type TemplateInput = Omit<NewTemplate, 'userId'>;

const findOwnedTemplate = Effect.fn('findOwnedTemplate')(function* (
  userId: UserId,
  id: TemplateId,
) {
  const templates = yield* TemplateRepository;
  const found = yield* templates.find(userId, id);
  return yield* Option.match(found, {
    onNone: () => Effect.fail(new TemplateNotFound()),
    onSome: Effect.succeed,
  });
});

export const listTemplates = Effect.fn('listTemplates')(function* (userId: UserId) {
  const templates = yield* TemplateRepository;
  return yield* templates.listFor(userId);
});

export const addTemplate = Effect.fn('addTemplate')(function* (
  userId: UserId,
  input: TemplateInput,
) {
  const templates = yield* TemplateRepository;
  yield* checkCategorized(userId, input);
  return yield* templates.add({ ...input, userId });
});

export const editTemplate = Effect.fn('editTemplate')(function* (
  userId: UserId,
  id: TemplateId,
  input: TemplateInput,
) {
  const templates = yield* TemplateRepository;
  const existing = yield* findOwnedTemplate(userId, id);
  yield* checkCategorized(userId, input);
  yield* templates.update({ ...input, id: existing.id, userId });
});

export const deleteTemplate = Effect.fn('deleteTemplate')(function* (
  userId: UserId,
  id: TemplateId,
) {
  const templates = yield* TemplateRepository;
  yield* templates.remove(yield* findOwnedTemplate(userId, id));
});

export const recordTemplate = Effect.fn('recordTemplate')(function* (
  userId: UserId,
  id: TemplateId,
  dates: ReadonlyArray<string>,
) {
  const { kind, accountId, categoryId, amount, note } = yield* findOwnedTemplate(userId, id);
  return yield* recordOnDates(userId, { kind, accountId, categoryId, amount, note }, dates);
});
