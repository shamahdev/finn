import { createServerFn } from '@tanstack/solid-start';
import { env } from 'cloudflare:workers';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { Schema } from 'effect';

import { Email, VerificationCode } from '../../domain/user/user';
import { createAuth, findEmailAuthMethods } from '../../infrastructure/auth/auth';
import { describeAuthError } from '../../infrastructure/auth/auth-errors';

export type AuthResult = { ok: true } | { ok: false; unverified?: true; message: string };
export type EmailAuthMethods = { hasPassword: boolean; hasPasskey: boolean };
export type EmailLookupResult =
  | { ok: true; methods: EmailAuthMethods }
  | { ok: false; message: string };

const toResult = async <T>(action: () => Promise<T>): Promise<AuthResult> => {
  try {
    await action();
    return { ok: true };
  } catch (error) {
    const described = describeAuthError(error);
    if (!described) {
      throw error;
    }
    return {
      ok: false,
      ...(described.code === 'EMAIL_NOT_VERIFIED' && { unverified: true as const }),
      message: described.message,
    };
  }
};

const SignInInput = Schema.Struct({ email: Email, password: Schema.NonEmptyString });
const VerifyInput = Schema.Struct({ email: Email, otp: VerificationCode });
const EmailInput = Schema.Struct({ email: Email });

export const getSessionUser = createServerFn({ method: 'GET' }).handler(async () => {
  const session = await createAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session) {
    return null;
  }
  const { id, name, email, emailVerified } = session.user;
  return { id, name, email, emailVerified };
});

export const getEmailAuthMethods = createServerFn({ method: 'POST' })
  .validator((input: typeof EmailInput.Encoded) => Schema.decodeUnknownSync(EmailInput)(input))
  .handler(async ({ data }): Promise<EmailLookupResult> => {
    const headers = getRequestHeaders();
    const clientIp =
      headers.get('cf-connecting-ip') ??
      headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      'local';
    const limit = await env.AUTH_LIMITER.limit({ key: `email-lookup:${clientIp}` });
    if (!limit.success) {
      return { ok: false, message: 'Too many attempts. Try again in a minute.' };
    }
    const methods = await findEmailAuthMethods(data.email);
    if (!methods.exists) {
      return { ok: false, message: 'No account found for that email. Sign up instead.' };
    }
    return {
      ok: true,
      methods: { hasPassword: methods.hasPassword, hasPasskey: methods.hasPasskey },
    };
  });

export const startSignUpOtp = createServerFn({ method: 'POST' })
  .validator((input: typeof EmailInput.Encoded) => Schema.decodeUnknownSync(EmailInput)(input))
  .handler(async ({ data }): Promise<AuthResult> => {
    const methods = await findEmailAuthMethods(data.email);
    if (methods.exists) {
      return { ok: false, message: 'That email is already registered. Sign in instead.' };
    }
    return toResult(() =>
      createAuth().api.sendVerificationOTP({
        body: { email: data.email, type: 'sign-in' },
        headers: getRequestHeaders(),
      }),
    );
  });

export const signIn = createServerFn({ method: 'POST' })
  .validator((input: typeof SignInInput.Encoded) => Schema.decodeUnknownSync(SignInInput)(input))
  .handler(({ data }) =>
    toResult(() => createAuth().api.signInEmail({ body: data, headers: getRequestHeaders() })),
  );

export const sendSignInOtp = createServerFn({ method: 'POST' })
  .validator((input: typeof EmailInput.Encoded) => Schema.decodeUnknownSync(EmailInput)(input))
  .handler(({ data }) =>
    toResult(() =>
      createAuth().api.sendVerificationOTP({
        body: { email: data.email, type: 'sign-in' },
        headers: getRequestHeaders(),
      }),
    ),
  );

export const signInWithOtp = createServerFn({ method: 'POST' })
  .validator((input: typeof VerifyInput.Encoded) => Schema.decodeUnknownSync(VerifyInput)(input))
  .handler(({ data }) =>
    toResult(() => createAuth().api.signInEmailOTP({ body: data, headers: getRequestHeaders() })),
  );

export const verifyEmail = createServerFn({ method: 'POST' })
  .validator((input: typeof VerifyInput.Encoded) => Schema.decodeUnknownSync(VerifyInput)(input))
  .handler(({ data }) =>
    toResult(() => createAuth().api.verifyEmailOTP({ body: data, headers: getRequestHeaders() })),
  );

export const resendCode = createServerFn({ method: 'POST' })
  .validator((input: typeof EmailInput.Encoded) => Schema.decodeUnknownSync(EmailInput)(input))
  .handler(({ data }) =>
    toResult(() =>
      createAuth().api.sendVerificationOTP({
        body: { email: data.email, type: 'email-verification' },
        headers: getRequestHeaders(),
      }),
    ),
  );

export const signOut = createServerFn({ method: 'POST' }).handler(() =>
  toResult(() => createAuth().api.signOut({ headers: getRequestHeaders() })),
);

// Google sign-in appears only where its secrets are set.
export const getSignInOptions = createServerFn({ method: 'GET' }).handler(() => ({
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
}));
