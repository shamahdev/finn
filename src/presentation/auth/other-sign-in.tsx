import { useNavigate } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Show, createSignal } from 'solid-js';

import { FormMessage } from '../components/form-message';
import { GoogleLogo } from '../components/brand-mark';
import { FingerprintIcon } from '../components/icons';
import { authClient } from './auth-client';

// "Continue with Google" and, on the sign-in screen, passkey sign-in.
export function OtherSignIn(props: { google: boolean; passkey?: boolean }) {
  const navigate = useNavigate();
  const [error, setError] = createSignal('');
  const [pending, setPending] = createSignal(false);

  const withGoogle = async () => {
    setError('');
    setPending(true);
    const result = await authClient.signIn.social({ provider: 'google', callbackURL: '/' });
    if (result.error) {
      setError(result.error.message ?? 'Google sign-in did not start. Try again.');
      setPending(false);
    }
  };

  const withPasskey = async () => {
    setError('');
    setPending(true);
    const result = await authClient.signIn.passkey();
    setPending(false);
    if (result?.error) {
      setError(result.error.message ?? 'That passkey did not work. Try again.');
      return;
    }
    await navigate({ to: '/' });
  };

  return (
    <Show when={props.google || props.passkey}>
      <div class="flex flex-col gap-2">
        <Show when={props.google}>
          <Button disabled={pending()} onClick={() => void withGoogle()}>
            <GoogleLogo />
            Continue with Google
          </Button>
        </Show>
        <Show when={props.passkey}>
          <Button disabled={pending()} onClick={() => void withPasskey()}>
            <FingerprintIcon />
            Sign in with a passkey
          </Button>
        </Show>
        <FormMessage error={error()} />
      </div>
    </Show>
  );
}
