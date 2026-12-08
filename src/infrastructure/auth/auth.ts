import { apiKey } from '@better-auth/api-key';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { tanstackStartCookies } from 'better-auth/tanstack-start/solid';
import { env } from 'cloudflare:workers';
import { Effect } from 'effect';

import { setUpNewUser } from '../../application/user/set-up-new-user';
import { UserId } from '../../domain/user/user';
import { createDb } from '../db/database';
import { schema } from '../db/schema';
import { sendVerificationCode } from '../email/resend';
import { DrizzleRepositories } from '../repositories/drizzle';

// `cookies: false` for callers outside a TanStack Start request, such as the
// MCP Durable Object, where there is no response to set cookies on.
export const createAuth = ({ cookies = true }: { cookies?: boolean } = {}) => {
  const db = createDb(env.DB);

  return betterAuth({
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
        sendVerificationOTP: ({ email, otp }) =>
          sendVerificationCode({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM }, email, otp),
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
};
