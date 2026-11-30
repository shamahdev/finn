import { Schema } from 'effect';

export const UserId = Schema.String.pipe(Schema.brand('UserId'));
export type UserId = typeof UserId.Type;

export const Email = Schema.String.check(
  Schema.isPattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Enter a valid email address.' }),
);

export const Password = Schema.String.check(
  Schema.isMinLength(8, { message: 'Use at least 8 characters.' }),
  Schema.isMaxLength(128, { message: 'Use at most 128 characters.' }),
);

export const VerificationCode = Schema.String.check(
  Schema.isPattern(/^\d{6}$/, { message: 'Enter the 6-digit code.' }),
);
