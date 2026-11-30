import { getRequestHeaders } from '@tanstack/solid-start/server';

import { UserId } from '../../domain/user/user';
import { createAuth } from '../../infrastructure/auth/auth';

export class NotSignedIn extends Error {
  constructor() {
    super('Sign in to continue.');
  }
}

export class KeyRefused extends Error {
  constructor(reason: string) {
    super(`Finn refused the Personal key: ${reason}`);
  }
}

// What a server function needs from a Personal key. A read-write key has both.
export type Access = 'read' | 'write';

const personalKeyFrom = (headers: Headers) => {
  const header = headers.get('x-api-key');
  if (header) {
    return header;
  }
  const bearer = headers.get('authorization')?.match(/^Bearer\s+(finn_\S+)$/i);
  return bearer?.[1] ?? null;
};

export const requireSessionUserId = async (): Promise<UserId> => {
  const session = await createAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session?.user.emailVerified) {
    throw new NotSignedIn();
  }
  return UserId.make(session.user.id);
};

// A signed-in session, or a Personal key with the access the call needs.
// A request with a key and no cookies skips the session lookup: Better Auth
// would refuse a POST without an Origin header, which scripts do not send.
export const requireUserId = async (access: Access = 'write'): Promise<UserId> => {
  const headers = getRequestHeaders();
  const key = personalKeyFrom(headers);
  if (key === null || headers.has('cookie')) {
    return requireSessionUserId();
  }
  const result = await createAuth().api.verifyApiKey({ body: { key } });
  if (!result.valid || !result.key) {
    throw new KeyRefused('it is unknown, revoked or expired.');
  }
  const granted = result.key.permissions?.finn ?? [];
  if (!granted.includes(access)) {
    throw new KeyRefused(access === 'write' ? 'it is read-only.' : 'it cannot read.');
  }
  return UserId.make(result.key.referenceId);
};
