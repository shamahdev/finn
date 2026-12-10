import { apiKey } from '@better-auth/api-key';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { tanstackStartCookies } from 'better-auth/tanstack-start/solid';
import { env } from 'cloudflare:workers';
import { and, eq, isNotNull } from 'drizzle-orm';
import { Effect } from 'effect';

import { setUpNewUser } from '../../application/user/set-up-new-user';
import { UserId } from '../../domain/user/user';
import { createDb } from '../db/database';
import { schema } from '../db/schema';
import { sendVerificationCode } from '../email/resend';
import { DrizzleRepositories } from '../repositories/drizzle';

export type EmailAuthMethods = {
  exists: boolean;
  hasPassword: boolean;
  hasPasskey: boolean;
};

export const findEmailAuthMethods = async (email: string): Promise<EmailAuthMethods> => {
  const db = createDb(env.DB);
  const [found] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, email.toLowerCase()))
    .limit(1);
  if (!found) {
    return { exists: false, hasPassword: false, hasPasskey: false };
  }
  const [credentials, passkeys] = await Promise.all([
    db
      .select({ id: schema.authAccount.id })
      .from(schema.authAccount)
      .where(
        and(
          eq(schema.authAccount.userId, found.id),
          eq(schema.authAccount.providerId, 'credential'),
          isNotNull(schema.authAccount.password),
        ),
      )
      .limit(1),
    db
      .select({ id: schema.passkey.id })
      .from(schema.passkey)
      .where(eq(schema.passkey.userId, found.id))
      .limit(1),
  ]);
  return {
    exists: true,
    hasPassword: credentials.length > 0,
    hasPasskey: passkeys.length > 0,
  };
};

const buildAuth = (db: ReturnType<typeof createDb>, cookies: boolean) =>
  betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    account: {
      modelName: 'authAccount',
      // Google confirms the email it returns, so signing in with Google links
      // to an existing login with the same email.
      accountLinking: { enabled: true, trustedProviders: ['google'] },
    },
    // Off until both Google secrets are set for the environment.
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              prompt: 'select_account',
            },
          }
        : {},
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              name: user.name?.trim() || user.email.split('@')[0] || 'User',
            },
          }),
          after: (user) =>
            Effect.runPromise(
              setUpNewUser(UserId.make(user.id)).pipe(Effect.provide(DrizzleRepositories(db))),
            ),
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: ({ email, otp, type }) =>
          sendVerificationCode(
            { apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM },
            email,
            otp,
            type === 'sign-in' ? 'sign-in' : 'email-verification',
          ),
      }),
      // Personal keys. They never stand in for a session, so a key cannot reach
      // the key or auth endpoints; server functions check them in requireUserId.
      apiKey({
        defaultPrefix: 'finn_',
        enableSessionForAPIKeys: false,
        keyExpiration: { defaultExpiresIn: null, minExpiresIn: 1, maxExpiresIn: 365 },
        rateLimit: { enabled: true, timeWindow: 60 * 1000, maxRequests: 120 },
      }),
      passkey({ rpID: new URL(env.BETTER_AUTH_URL).hostname, rpName: 'Finn' }),
      ...(cookies ? [tanstackStartCookies()] : []),
    ],
  });

type AuthInstance = ReturnType<typeof buildAuth>;
const authCache = new WeakMap<
  D1Database,
  { withCookies?: AuthInstance; withoutCookies?: AuthInstance }
>();

// `cookies: false` for callers outside a TanStack Start request, such as the
// MCP Durable Object, where there is no response to set cookies on.
export const createAuth = ({ cookies = true }: { cookies?: boolean } = {}) => {
  const binding = env.DB;
  let entry = authCache.get(binding);
  if (!entry) {
    entry = {};
    authCache.set(binding, entry);
  }
  if (cookies) {
    entry.withCookies ??= buildAuth(createDb(binding), true);
    return entry.withCookies;
  }
  entry.withoutCookies ??= buildAuth(createDb(binding), false);
  return entry.withoutCookies;
};
