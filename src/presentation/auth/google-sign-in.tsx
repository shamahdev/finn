import { Button } from '@ui-sdk/solid/button';
import { Show, createSignal } from 'solid-js';

import { GoogleLogo } from '../components/brand-mark';
import { FormMessage } from '../components/form-message';
import { authClient } from './auth-client';

export function GoogleSignIn(props: { enabled: boolean }) {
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

  return (
    <Show when={props.enabled}>
      <div class="flex flex-col gap-3">
        <div class="flex items-center gap-3 text-xs text-(--ui-muted-foreground)">
          <span class="h-px flex-1 bg-(--ui-border)" />
          <span>or</span>
          <span class="h-px flex-1 bg-(--ui-border)" />
        </div>
        <Button class="h-11 rounded-full" disabled={pending()} onClick={() => void withGoogle()}>
          <GoogleLogo />
          Continue with Google
        </Button>
        <FormMessage error={error()} />
      </div>
    </Show>
  );
}
