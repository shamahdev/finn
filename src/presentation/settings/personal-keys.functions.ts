import { createServerFn } from '@tanstack/solid-start';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { Schema } from 'effect';

import { createAuth } from '../../infrastructure/auth/auth';
import { requireSessionUserId } from '../server/current-user';

// Personal keys are managed with a signed-in session only, so a key cannot
// create or revoke keys.

const Permission = Schema.Literals(['read', 'read-write']);
export type Permission = typeof Permission.Type;

const CreateInput = Schema.Struct({
  name: Schema.Trim.check(
    Schema.isMinLength(1, { message: 'Enter a name.' }),
    Schema.isMaxLength(50, { message: 'Use at most 50 characters.' }),
  ),
  permission: Permission,
  expiresInDays: Schema.NullOr(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 365 }))),
});
const IdInput = Schema.Struct({ id: Schema.String });

const ListedKey = Schema.Struct({
  id: Schema.String,
  name: Schema.NullishOr(Schema.String),
  start: Schema.NullishOr(Schema.String),
  permissions: Schema.NullishOr(Schema.Record(Schema.String, Schema.Array(Schema.String))),
  expiresAt: Schema.Unknown,
  lastRequest: Schema.Unknown,
  createdAt: Schema.Unknown,
});

// Dates come back as Date objects or strings, depending on the adapter.
const isoOrNull = (value: unknown) =>
  value === null || value === undefined ? null : new Date(String(value)).toISOString();

const permissionsFor = (permission: Permission) => ({
  finn: permission === 'read' ? ['read'] : ['read', 'write'],
});

export const getPersonalKeys = createServerFn({ method: 'GET' }).handler(async () => {
  await requireSessionUserId();
  const result = await createAuth().api.listApiKeys({ headers: getRequestHeaders() });
  const keys: ReadonlyArray<unknown> = Array.isArray(result) ? result : result.apiKeys;
  return keys.map((raw) => {
    const key = Schema.decodeUnknownSync(ListedKey)(raw);
    return {
      id: key.id,
      name: key.name ?? 'Unnamed key',
      start: key.start ?? '',
      permission: key.permissions?.finn?.includes('write') ? 'read-write' : 'read',
      expiresAt: isoOrNull(key.expiresAt),
      lastRequest: isoOrNull(key.lastRequest),
      createdAt: isoOrNull(key.createdAt) ?? '',
    };
  });
});

// Returns the key itself. Finn stores only its hash, so this is the one time
// the User can copy it.
export const createPersonalKey = createServerFn({ method: 'POST' })
  .validator((input: typeof CreateInput.Encoded) => Schema.decodeUnknownSync(CreateInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireSessionUserId();
    const created = await createAuth().api.createApiKey({
      body: {
        name: data.name,
        userId,
        permissions: permissionsFor(data.permission),
        expiresIn: data.expiresInDays === null ? null : data.expiresInDays * 24 * 60 * 60,
      },
    });
    return { ok: true as const, key: created.key };
  });

const computeTtlDays = (createdAt: unknown, expiresAt: unknown): number | null => {
  if (expiresAt === null || expiresAt === undefined) {
    return null;
  }
  const expiresMs = new Date(String(expiresAt)).getTime();
  const createdMs =
    createdAt === null || createdAt === undefined
      ? Date.now()
      : new Date(String(createdAt)).getTime();
  if (!Number.isFinite(expiresMs) || !Number.isFinite(createdMs)) {
    return 90;
  }
  const days = Math.round((expiresMs - createdMs) / 86_400_000);
  return Math.max(1, Math.min(365, days));
};

export const rollPersonalKey = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireSessionUserId();
    const headers = getRequestHeaders();
    const existingRaw = await createAuth().api.getApiKey({
      query: { id: data.id },
      headers,
    });
    const existing = Schema.decodeUnknownSync(ListedKey)(existingRaw);
    const permission: Permission = existing.permissions?.finn?.includes('write')
      ? 'read-write'
      : 'read';
    const ttlDays = computeTtlDays(existing.createdAt, existing.expiresAt);
    const created = await createAuth().api.createApiKey({
      body: {
        name: existing.name ?? 'Unnamed key',
        userId,
        permissions: permissionsFor(permission),
        expiresIn: ttlDays === null ? null : ttlDays * 24 * 60 * 60,
      },
    });
    await createAuth().api.deleteApiKey({
      body: { keyId: data.id },
      headers,
    });
    return { ok: true as const, key: created.key };
  });

export const revokePersonalKey = createServerFn({ method: 'POST' })
  .validator((input: typeof IdInput.Encoded) => Schema.decodeUnknownSync(IdInput)(input))
  .handler(async ({ data }) => {
    await requireSessionUserId();
    await createAuth().api.deleteApiKey({
      body: { keyId: data.id },
      headers: getRequestHeaders(),
    });
    return { ok: true as const };
  });
