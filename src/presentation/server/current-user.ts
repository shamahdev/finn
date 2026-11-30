import { getRequestHeaders } from '@tanstack/solid-start/server';

import { UserId } from '../../domain/user/user';
import { createAuth } from '../../infrastructure/auth/auth';

export class NotSignedIn extends Error {
  constructor() {
    super('Sign in to continue.');
  }
}

export const requireUserId = async (): Promise<UserId> => {
  const session = await createAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session?.user.emailVerified) {
    throw new NotSignedIn();
  }
  return UserId.make(session.user.id);
};
