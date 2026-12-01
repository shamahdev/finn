import { createServerFn } from '@tanstack/solid-start';
import { env } from 'cloudflare:workers';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { Schema } from 'effect';

import { Email, Password, VerificationCode } from '../../domain/user/user';
import { createAuth } from '../../infrastructure/auth/auth';
import { describeAuthError } from '../../infrastructure/auth/auth-errors';

export type AuthResult = { ok: true } | { ok: false; unverified?: true; message: string };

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

const SignUpInput = Schema.Struct({
  name: Schema.NonEmptyString,
  email: Email,
  password: Password,
});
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

export const signUp = createServerFn({ method: 'POST' })
  .validator((input: typeof SignUpInput.Encoded) => Schema.decodeUnknownSync(SignUpInput)(input))
  .handler(({ data }) =>
    toResult(() => createAuth().api.signUpEmail({ body: data, headers: getRequestHeaders() })),
  );

export const signIn = createServerFn({ method: 'POST' })
  .validator((input: typeof SignInInput.Encoded) => Schema.decodeUnknownSync(SignInInput)(input))
  .handler(({ data }) =>
    toResult(() => createAuth().api.signInEmail({ body: data, headers: getRequestHeaders() })),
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
