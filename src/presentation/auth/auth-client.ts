import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/client';

// Browser-side Better Auth, for the steps that must run in the browser: the
// Google redirect and passkey ceremonies. Everything else goes through
// server functions.
export const authClient = createAuthClient({ plugins: [passkeyClient()] });
