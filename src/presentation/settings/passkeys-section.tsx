import { useRouter } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { For, Show, createSignal } from 'solid-js';

import { authClient } from '../auth/auth-client';
import { FormMessage } from '../components/form-message';
import type { getPasskeys } from './passkeys.functions';

type Passkey = Awaited<ReturnType<typeof getPasskeys>>[number];

export function PasskeysSection(props: { passkeys: ReadonlyArray<Passkey> }) {
  const router = useRouter();
  const [error, setError] = createSignal('');
  const [pending, setPending] = createSignal(false);

  const run = async (action: () => Promise<{ error: { message?: string } | null } | undefined>) => {
    setError('');
    setPending(true);
    const result = await action();
    setPending(false);
    if (result?.error) {
      setError(result.error.message ?? 'That did not work. Try again.');
      return false;
    }
    await router.invalidate();
    return true;
  };

  return (
    <section class="flex flex-col gap-3" aria-labelledby="passkeys-heading">
      <h2 id="passkeys-heading" class="text-lg font-semibold">
        Passkeys
      </h2>
      <p class="text-sm text-(--ui-muted-foreground)">
        A passkey signs you in with the screen lock of a device or a security key, without a
        password.
      </p>
      <Show when={props.passkeys.length > 0}>
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
          <For each={props.passkeys}>
            {(passkey) => (
              <li class="flex items-center gap-3 px-3 py-2">
                <span class="flex-1">{passkey.name}</span>
                <Button
                  disabled={pending()}
                  onClick={() =>
                    void run(() => authClient.passkey.deletePasskey({ id: passkey.id }))
                  }
                >
                  Remove
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <form
        class="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const name = String(new FormData(form).get('name') ?? '').trim() || 'Passkey';
          void run(() => authClient.passkey.addPasskey({ name })).then((ok) => ok && form.reset());
        }}
      >
        <Field name="name" class="flex-1">
          <FieldLabel>Passkey name</FieldLabel>
          <Input maxlength={50} placeholder="For example, MacBook" />
        </Field>
        <Button type="submit" disabled={pending()}>
          Add passkey
        </Button>
      </form>
      <FormMessage error={error()} />
    </section>
  );
}
