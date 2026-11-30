import { useNavigate } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { resendCode, verifyEmail } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createVerifyViewModel(email: Accessor<string>) {
  const navigate = useNavigate();
  const action = createFormAction();
  const [notice, setNotice] = createSignal('');

  const submit = (form: HTMLFormElement) => {
    setNotice('');
    const otp = String(new FormData(form).get('otp'));
    return action.run(
      () => verifyEmail({ data: { email: email(), otp } }),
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
      () => resendCode({ data: { email: email() } }),
      (result) => {
        if (result.ok) {
          setNotice(`We sent a new code to ${email()}.`);
        }
      },
    );
  };

  return { pending: action.pending, error: action.error, notice, submit, resend };
}
