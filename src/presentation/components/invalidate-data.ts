import type { AnyRouter } from '@tanstack/solid-router';

import { getSessionUser } from '../auth/auth.functions';

type SessionUser = Awaited<ReturnType<typeof getSessionUser>>;

const SESSION_CACHE_TTL_MS = 60_000;
let cachedSession: { user: NonNullable<SessionUser>; expiresAt: number } | null = null;

// Browser-only short-lived cache for `/_app` `beforeLoad` so tab switches start
// the page loader immediately. Every server function still verifies auth on the server.
export const getCachedSessionUser = async (): Promise<SessionUser> => {
  if (typeof window === 'undefined') {
    return getSessionUser();
  }
  if (cachedSession && Date.now() < cachedSession.expiresAt) {
    return cachedSession.user;
  }
  const user = await getSessionUser();
  if (user?.emailVerified) {
    cachedSession = { user, expiresAt: Date.now() + SESSION_CACHE_TTL_MS };
  } else {
    cachedSession = null;
  }
  return user;
};

export const clearSessionUserCache = () => {
  cachedSession = null;
};

const invalidationListeners = new Set<() => void>();

export const onAppDataInvalidated = (listener: () => void) => {
  invalidationListeners.add(listener);
  return () => {
    invalidationListeners.delete(listener);
  };
};

// Re-runs active data loaders without re-running the `/_app` auth check.
export const invalidateAppData = (router: AnyRouter) => {
  for (const listener of invalidationListeners) {
    listener();
  }
  return router.invalidate({
    filter: (match) => match.routeId !== '/_app',
  });
};
