import { useRouter } from '@tanstack/solid-router';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { toast } from '@ui-sdk/solid/toast';
import { For, Show, createSignal } from 'solid-js';

import { authClient } from '../auth/auth-client';
import { ActionSheet, ActionSheetHeader, ActionSheetSubmit } from '../components/action-sheet';
import { FormMessage } from '../components/form-message';
import { HelpTooltip } from '../components/help-tooltip';
import { FingerprintIcon, PencilIcon, TrashIcon } from '../components/icons';
import { invalidateAppData } from '../components/invalidate-data';
import type { getPasskeys } from './passkeys.functions';

type Passkey = Awaited<ReturnType<typeof getPasskeys>>[number];

export function PasskeysSection(props: { passkeys: ReadonlyArray<Passkey> }) {
  const router = useRouter();
  const [error, setError] = createSignal('');
  const [pending, setPending] = createSignal(false);
  const [removing, setRemoving] = createSignal<Passkey | null>(null);
  const [renaming, setRenaming] = createSignal<Passkey | null>(null);

  const run = async (
    action: () => Promise<{ error: { message?: string } | null } | undefined>,
    successMessage: string,
  ) => {
    setError('');
    setPending(true);
    try {
      const result = await action();
      if (result?.error) {
        setError(result.error.message ?? 'That did not work. Try again.');
        return false;
      }
      toast.success(successMessage);
      void invalidateAppData(router);
      return true;
    } catch {
      setError('Passkey request was cancelled or failed. Try again.');
      return false;
    } finally {
      setPending(false);
    }
  };

  const confirmRename = async (rawName: string) => {
    const passkey = renaming();
    if (!passkey) {
      return;
    }
    const name = rawName.trim();
    if (!name) {
      setError('Enter a name.');
      return;
    }
    if (name === passkey.name) {
      setError('');
      setRenaming(null);
      return;
    }
    const ok = await run(
      () => authClient.passkey.updatePasskey({ id: passkey.id, name }),
      'Passkey renamed',
    );
    if (ok) {
      setRenaming(null);
    }
  };

  const confirmRemove = async () => {
    const passkey = removing();
    if (!passkey) {
      return;
    }
    const ok = await run(
      () => authClient.passkey.deletePasskey({ id: passkey.id }),
      'Passkey removed',
    );
    if (ok) {
      setRemoving(null);
    }
  };

  return (
    <section class="flex flex-col gap-3" aria-labelledby="passkeys-heading">
      <div class="flex items-center gap-1.5">
        <h2 id="passkeys-heading" class="text-base font-semibold">
          Passkeys
        </h2>
        <HelpTooltip label="About passkeys">
          Sign in with your device screen lock or a security key instead of a password.
        </HelpTooltip>
      </div>
      <Show
        when={props.passkeys.length > 0}
        fallback={
          <p class="text-sm text-(--ui-muted-foreground)">
            No passkeys registered yet. Add one to sign in faster with Touch ID, Face ID, or a
            security key.
          </p>
        }
      >
        <ul class="finn-inset flex flex-col divide-y divide-(--ui-border) overflow-hidden">
          <For each={props.passkeys}>
            {(passkey) => (
              <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span class="min-w-0 flex-1 truncate text-sm font-medium">{passkey.name}</span>
                <div class="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    class="h-8 rounded-full px-3 text-xs"
                    disabled={pending()}
                    onClick={() => {
                      setError('');
                      setRenaming(passkey);
                    }}
                  >
                    <PencilIcon class="size-3.5" />
                    Rename
                  </Button>
                  <Button
                    class="h-8 rounded-full px-3 text-xs"
                    disabled={pending()}
                    onClick={() => {
                      setError('');
                      setRemoving(passkey);
                    }}
                  >
                    <TrashIcon class="size-3.5" />
                    Remove
                  </Button>
                </div>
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
          void run(() => authClient.passkey.addPasskey({ name }), 'Passkey added').then(
            (ok) => ok && form.reset(),
          );
        }}
      >
        <Field name="name" class="min-w-0 flex-1 basis-full sm:basis-auto">
          <Input
            maxlength={50}
            aria-label="Passkey name"
            placeholder="Passkey name (e.g. MacBook)"
          />
        </Field>
        <Button
          type="submit"
          data-variant="solid"
          disabled={pending()}
          class="h-9 w-full rounded-full px-4 sm:w-auto"
        >
          <FingerprintIcon class="size-4" />
          {pending() ? 'Working...' : 'Add passkey'}
        </Button>
      </form>
      <FormMessage error={removing() || renaming() ? '' : error()} />

      <ActionSheet
        open={renaming() !== null}
        onOpenChange={(open) => {
          if (!open) {
            setError('');
            setRenaming(null);
          }
        }}
      >
        <Show when={renaming()} keyed>
          {(passkey) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void confirmRename(String(new FormData(event.currentTarget).get('name') ?? ''));
              }}
            >
              <ActionSheetHeader>Rename {passkey.name}</ActionSheetHeader>
              <Field name="name">
                <FieldLabel>Name</FieldLabel>
                <Input required maxlength={50} defaultValue={passkey.name} />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <ActionSheetSubmit error={error()} disabled={pending()}>
                Save
              </ActionSheetSubmit>
            </form>
          )}
        </Show>
      </ActionSheet>

      <AlertDialog
        open={removing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            setError('');
            setRemoving(null);
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Remove {removing()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You will no longer be able to sign in with this passkey. You can still sign in using a
              6-digit email code.
            </AlertDialogDescription>
            <FormMessage error={error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={pending()}
                onClick={() => void confirmRemove()}
              >
                {pending() ? 'Removing...' : 'Remove'}
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
