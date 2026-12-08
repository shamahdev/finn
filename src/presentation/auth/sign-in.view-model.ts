import { useNavigate } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';

import { authClient } from './auth-client';
import { getEmailAuthMethods, sendSignInOtp, signIn } from './auth.functions';
import type { EmailAuthMethods } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createSignInViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();
  const [step, setStep] = createSignal<'email' | 'method'>('email');
  const [email, setEmail] = createSignal('');
  const [methods, setMethods] = createSignal<EmailAuthMethods>({
    hasPassword: false,
    hasPasskey: false,
  });

  const submitEmail = (form: HTMLFormElement) => {
    const entered = String(new FormData(form).get('email')).trim();
    return action.run(
      () => getEmailAuthMethods({ data: { email: entered } }),
      (result) => {
        if (result.ok) {
          setEmail(entered);
          setMethods(result.methods);
          setStep('method');
        }
      },
    );
  };

  const backToEmail = () => {
    action.clear();
    setStep('email');
  };

  const submitPassword = (form: HTMLFormElement) => {
    const password = String(new FormData(form).get('password'));
    const currentEmail = email();
    return action.run(
      () => signIn({ data: { email: currentEmail, password } }),
      (result) => {
        if (result.ok) {
          return navigate({ to: '/' });
        }
        if (result.unverified) {
          return navigate({ to: '/verify', search: { email: currentEmail, mode: 'verify' } });
        }
      },
    );
  };

  const submitOtp = () => {
    const currentEmail = email();
    return action.run(
      () => sendSignInOtp({ data: { email: currentEmail } }),
      async (result) => {
        if (result.ok) {
          await navigate({ to: '/verify', search: { email: currentEmail, mode: 'sign-in' } });
        }
      },
    );
  };

  const submitPasskey = () =>
    action.run(
      async () => {
        const result = await authClient.signIn.passkey();
        if (result?.error) {
          return {
            ok: false as const,
            message: result.error.message ?? 'That passkey did not work. Try again.',
          };
        }
        return { ok: true as const };
      },
      async (result) => {
        if (result.ok) {
          await navigate({ to: '/' });
        }
      },
    );

  return {
    step,
    email,
    methods,
    pending: action.pending,
    error: action.error,
    submitEmail,
    backToEmail,
    submitPassword,
    submitOtp,
    submitPasskey,
  };
}
