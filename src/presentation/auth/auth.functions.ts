import { createServerFn } from '@tanstack/solid-start';
import { getRequestHeaders } from '@tanstack/solid-start/server';
import { isAPIError } from 'better-auth/api';
import { Schema } from 'effect';

import { Email, Password, VerificationCode } from '../../domain/user/user';
import { createAuth } from '../../infrastructure/auth/auth';

export type AuthResult = { ok: true } | { ok: false; unverified?: true; message: string };

const messages = new Map([
  ['INVALID_EMAIL_OR_PASSWORD', 'That email and password do not match.'],
  ['USER_ALREADY_EXISTS', 'That email is already registered. Sign in instead.'],
  ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'That email is already registered. Sign in instead.'],
  ['EMAIL_NOT_VERIFIED', 'Verify your email to continue. We sent you a new code.'],
  ['INVALID_OTP', 'That code is not right. Check the email and try again.'],
  ['OTP_EXPIRED', 'That code has expired. Send a new one.'],
  ['TOO_MANY_ATTEMPTS', 'Too many wrong codes. Send a new one.'],
]);

const toResult = async <T>(action: () => Promise<T>): Promise<AuthResult> => {
  try {
    await action();
    return { ok: true };
  } catch (error) {
    if (!isAPIError(error)) {
      throw error;
    }
    const code = error.body?.code ?? '';
    return {
      ok: false,
      ...(code === 'EMAIL_NOT_VERIFIED' && { unverified: true as const }),
      message: messages.get(code) ?? error.body?.message ?? 'Something went wrong. Try again.',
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
