import { createServerFn } from '@tanstack/solid-start';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { Schema } from 'effect';

import { createAuth } from '../../infrastructure/auth/auth';
import { requireSessionUserId } from '../server/current-user';

const Listed = Schema.Struct({
  id: Schema.String,
  name: Schema.NullishOr(Schema.String),
  createdAt: Schema.Unknown,
});

export const getPasskeys = createServerFn({ method: 'GET' }).handler(async () => {
  await requireSessionUserId();
  const passkeys: ReadonlyArray<unknown> = await createAuth().api.listPasskeys({
    headers: getRequestHeaders(),
  });
  return passkeys.map((raw) => {
    const passkey = Schema.decodeUnknownSync(Listed)(raw);
    return {
      id: passkey.id,
      name: passkey.name ?? 'Passkey',
      createdAt:
        passkey.createdAt === null || passkey.createdAt === undefined
          ? null
          : new Date(String(passkey.createdAt)).toISOString(),
    };
  });
});
