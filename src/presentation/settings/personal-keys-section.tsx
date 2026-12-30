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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For, Show } from 'solid-js';

import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { CopyButton } from '../components/copy-button';
import { FormMessage } from '../components/form-message';
import { HelpTooltip } from '../components/help-tooltip';
import { PlusIcon, RotateCcwIcon, TrashIcon } from '../components/icons';
import type { getPersonalKeys } from './personal-keys.functions';
import { createPersonalKeysViewModel } from './personal-keys.view-model';

type PersonalKey = Awaited<ReturnType<typeof getPersonalKeys>>[number];

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });

export function PersonalKeysSection(props: { keys: ReadonlyArray<PersonalKey> }) {
  const vm = createPersonalKeysViewModel();

  return (
    <section class="flex flex-col gap-3" aria-labelledby="keys-heading">
      <div class="flex items-center gap-1.5">
        <h2 id="keys-heading" class="text-base font-semibold">
          Personal keys
        </h2>
        <HelpTooltip label="About personal keys">
          Lets an agent or script access your account via the x-api-key header (write requests also
          require Origin). A key cannot create or revoke keys.
        </HelpTooltip>
      </div>
      <Show
        when={props.keys.length > 0}
        fallback={
          <p class="text-sm text-(--ui-muted-foreground)">
            No Personal keys yet. Create one below to connect an AI agent or script.
          </p>
        }
      >
        <ul class="finn-inset flex flex-col divide-y divide-(--ui-border) overflow-hidden">
          <For each={props.keys}>
            {(key) => (
              <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="truncate text-sm font-medium">{key.name}</span>
                  <span class="break-words text-xs text-(--ui-muted-foreground)">
                    {key.start}… · {key.permission === 'read' ? 'Read only' : 'Read and write'} ·{' '}
                    {key.expiresAt ? `expires ${day(key.expiresAt)}` : 'never expires'}
                    {key.lastRequest ? ` · last used ${day(key.lastRequest)}` : ''}
                  </span>
                </span>
                <div class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                  <Button
                    class="h-8 rounded-full px-3 text-xs"
                    disabled={vm.pending()}
                    onClick={() => vm.openRoll({ id: key.id, name: key.name })}
                  >
                    <RotateCcwIcon class="size-3.5" />
                    Rotate
                  </Button>
                  <Button
                    data-variant="destructive"
                    class="h-8 rounded-full px-3 text-xs"
                    disabled={vm.pending()}
                    onClick={() => vm.openRevoke({ id: key.id, name: key.name })}
                  >
                    <TrashIcon class="size-3.5" />
                    Revoke
                  </Button>
                </div>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <form
        class="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.create(event.currentTarget);
        }}
      >
        <Field name="name" class="min-w-40 flex-1 basis-full sm:basis-auto">
          <FieldLabel>Key name</FieldLabel>
          <Input required maxlength={50} />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>
        <Field class="min-w-0 flex-1 sm:w-40 sm:flex-none">
          <FieldLabel>Permission</FieldLabel>
          <Select name="permission" defaultValue="read-write">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="read">Read only</SelectItem>
              <SelectItem value="read-write">Read and write</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field class="min-w-0 flex-1 sm:w-36 sm:flex-none">
          <FieldLabel>Expires</FieldLabel>
          <Select name="expiry" defaultValue="90">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">In 30 days</SelectItem>
              <SelectItem value="90">In 90 days</SelectItem>
              <SelectItem value="365">In 1 year</SelectItem>
              <SelectItem value="never">Never</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Button
          type="submit"
          data-variant="solid"
          disabled={vm.pending()}
          class="h-9 w-full rounded-full px-4 sm:w-auto"
        >
          <PlusIcon class="size-4" />
          Create key
        </Button>
      </form>
      <FormMessage error={vm.created() || vm.rolling() || vm.revoking() ? '' : vm.error()} />

      <ActionSheet
        closeButton={false}
        open={vm.created() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.dismissCreated();
          }
        }}
      >
        <div class="flex flex-col gap-4">
          <ActionSheetTitle>Copy your Personal key</ActionSheetTitle>
          <ActionSheetDescription>
            Finn stores only a hash of it, so this is the only time it is shown.
          </ActionSheetDescription>
          <div class="flex items-center gap-2">
            <Input
              readonly
              aria-label="Personal key"
              value={vm.created() ?? ''}
              class="flex-1 font-mono"
            />
            <CopyButton value={vm.created() ?? ''} label="Copy personal key" />
          </div>
          <div class="flex justify-end">
            <ActionSheetClose data-variant="solid" class="h-9 rounded-full px-4">
              I copied this key
            </ActionSheetClose>
          </div>
        </div>
      </ActionSheet>

      <AlertDialog
        open={vm.rolling() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeRoll();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Roll {vm.rolling()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Creates a replacement key with the same name and permissions, then revokes the current
              key at once.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={vm.pending()}
                onClick={() => void vm.confirmRoll()}
              >
                Roll key
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={vm.revoking() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeRevoke();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Revoke {vm.revoking()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Agents and scripts that use it stop working at once.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={vm.pending()}
                onClick={() => vm.confirmRevoke()}
              >
                Revoke
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
