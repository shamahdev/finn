import { useRouter } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { For, Show, createSignal } from 'solid-js';

import { authClient } from '../auth/auth-client';
import { FormMessage } from '../components/form-message';
import { HelpTooltip } from '../components/help-tooltip';
import { FingerprintIcon, TrashIcon } from '../components/icons';
import { invalidateAppData } from '../components/invalidate-data';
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
    void invalidateAppData(router);
    return true;
  };

  return (
    <section class="flex flex-col gap-3" aria-labelledby="passkeys-heading">
      <div class="flex items-center gap-1.5">
        <h2 id="passkeys-heading" class="text-lg font-semibold">
          Passkeys
        </h2>
        <HelpTooltip label="About passkeys">
          Sign in with your device screen lock or a security key instead of a password.
        </HelpTooltip>
      </div>
      <Show when={props.passkeys.length > 0}>
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
          <For each={props.passkeys}>
            {(passkey) => (
              <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span class="min-w-0 flex-1 truncate">{passkey.name}</span>
                <Button
                  disabled={pending()}
                  onClick={() =>
                    void run(() => authClient.passkey.deletePasskey({ id: passkey.id }))
                  }
                >
                  <TrashIcon />
                  Remove
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <form
        class="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const name = String(new FormData(form).get('name') ?? '').trim() || 'Passkey';
          void run(() => authClient.passkey.addPasskey({ name })).then((ok) => ok && form.reset());
        }}
      >
        <Field name="name" class="min-w-44 flex-1">
          <Input
            maxlength={50}
            aria-label="Passkey name"
            placeholder="Passkey name (e.g. MacBook)"
          />
        </Field>
        <Button type="submit" disabled={pending()} class="w-full sm:w-auto">
          <FingerprintIcon />
          Add passkey
        </Button>
      </form>
      <FormMessage error={error()} />
    </section>
  );
}
