import { isAPIError } from 'better-auth/api';

const messages = new Map([
  ['INVALID_EMAIL_OR_PASSWORD', 'That email and password do not match.'],
  ['USER_ALREADY_EXISTS', 'That email is already registered. Sign in instead.'],
  ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'That email is already registered. Sign in instead.'],
  ['EMAIL_NOT_VERIFIED', 'Verify your email to continue. We sent you a new code.'],
  ['INVALID_OTP', 'That code is not right. Check the email and try again.'],
  ['OTP_EXPIRED', 'That code has expired. Send a new one.'],
  ['TOO_MANY_ATTEMPTS', 'Too many wrong codes. Send a new one.'],
]);

// The User-facing message and Better Auth code of an auth error, or null when
// the error did not come from Better Auth.
export const describeAuthError = (error: unknown) => {
  if (!isAPIError(error)) {
    return null;
  }
  const code = error.body?.code ?? '';
  return {
    code,
    message: messages.get(code) ?? error.body?.message ?? 'Something went wrong. Try again.',
  };
};
