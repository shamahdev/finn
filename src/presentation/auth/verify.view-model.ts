import { useNavigate } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { resendCode, sendSignInOtp, signInWithOtp, verifyEmail } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export type VerifyMode = 'sign-in' | 'verify';

const modeConfig = {
  'sign-in': {
    submitLabel: 'Continue',
    verify: (email: string, otp: string) => signInWithOtp({ data: { email, otp } }),
    resend: (email: string) => sendSignInOtp({ data: { email } }),
  },
  verify: {
    submitLabel: 'Verify',
    verify: (email: string, otp: string) => verifyEmail({ data: { email, otp } }),
    resend: (email: string) => resendCode({ data: { email } }),
  },
} as const;

export function createVerifyViewModel(email: Accessor<string>, mode: Accessor<VerifyMode>) {
  const navigate = useNavigate();
  const action = createFormAction();
  const [notice, setNotice] = createSignal('');

  const submitLabel = () => modeConfig[mode()].submitLabel;

  const submit = (form: HTMLFormElement) => {
    setNotice('');
    const otp = String(new FormData(form).get('otp'));
    return action.run(
      () => modeConfig[mode()].verify(email(), otp),
      async (result) => {
        if (result.ok) {
          await navigate({ to: '/' });
        }
      },
    );
  };

  const resend = () => {
    setNotice('');
    return action.run(
      () => modeConfig[mode()].resend(email()),
      (result) => {
        if (result.ok) {
          setNotice(`We sent a new code to ${email()}.`);
        }
      },
    );
  };

  return { pending: action.pending, error: action.error, notice, submitLabel, submit, resend };
}
