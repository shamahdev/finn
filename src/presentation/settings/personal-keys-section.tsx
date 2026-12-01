import { Button } from '@ui-sdk/solid/button';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import { For, Show, createSignal } from 'solid-js';

import { FormMessage } from '../components/form-message';
import { HelpTooltip } from '../components/help-tooltip';
import { CheckIcon, CopyIcon, PlusIcon, TrashIcon } from '../components/icons';
import type { getPersonalKeys } from './personal-keys.functions';
import { createPersonalKeysViewModel } from './personal-keys.view-model';

type PersonalKey = Awaited<ReturnType<typeof getPersonalKeys>>[number];

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });

export function PersonalKeysSection(props: { keys: ReadonlyArray<PersonalKey> }) {
  const vm = createPersonalKeysViewModel();
  const [copied, setCopied] = createSignal(false);

  return (
    <section class="flex flex-col gap-3" aria-labelledby="keys-heading">
      <div class="flex items-center gap-1.5">
        <h2 id="keys-heading" class="text-lg font-semibold">
          Personal keys
        </h2>
        <HelpTooltip label="About personal keys">
          Lets an agent or script act as you via the x-api-key header (mutations also need Origin).
          A key cannot create or revoke keys.
        </HelpTooltip>
      </div>
      <Show when={props.keys.length > 0}>
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
          <For each={props.keys}>
            {(key) => (
              <li class="flex flex-wrap items-center gap-3 px-3 py-2">
                <span class="flex flex-1 flex-col">
                  <span>{key.name}</span>
                  <span class="text-xs text-(--ui-muted-foreground)">
                    {key.start}… · {key.permission === 'read' ? 'Read only' : 'Read and write'} ·{' '}
                    {key.expiresAt ? `expires ${day(key.expiresAt)}` : 'never expires'}
                    {key.lastRequest ? ` · last used ${day(key.lastRequest)}` : ''}
                  </span>
                </span>
                <Button
                  disabled={vm.pending()}
                  onClick={() => vm.openRevoke({ id: key.id, name: key.name })}
                >
                  <TrashIcon />
                  Revoke
                </Button>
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
        <Field name="name" class="min-w-40 flex-1">
          <FieldLabel>Key name</FieldLabel>
          <Input required maxlength={50} />
          <FieldError match="valueMissing">Enter a name.</FieldError>
        </Field>
        <Field class="w-40">
          <FieldLabel>Permission</FieldLabel>
          <Select name="permission" defaultValue="read">
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="read">Read only</SelectItem>
              <SelectItem value="read-write">Read and write</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field class="w-36">
          <FieldLabel>Expires</FieldLabel>
          <Select name="expiry" defaultValue="90">
            <SelectTrigger>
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
        <Button type="submit" disabled={vm.pending()}>
          <PlusIcon />
          Create key
        </Button>
      </form>
      <FormMessage error={vm.created() || vm.revoking() ? '' : vm.error()} />

      <Dialog
        open={vm.created() !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCopied(false);
            vm.dismissCreated();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <div class="flex flex-col gap-4">
            <DialogTitle>Copy your Personal key</DialogTitle>
            <DialogDescription>
              Finn stores only a hash of it, so this is the only time it is shown.
            </DialogDescription>
            <div class="flex items-center gap-2">
              <Input
                readonly
                aria-label="Personal key"
                value={vm.created() ?? ''}
                class="flex-1 font-mono"
              />
              <Tooltip
                closeOnPress={false}
                onOpenChangeComplete={(open) => !open && setCopied(false)}
              >
                <TooltipTrigger
                  aria-label={copied() ? 'Copied' : 'Copy personal key'}
                  onClick={() => {
                    const value = vm.created();
                    if (value) {
                      void navigator.clipboard?.writeText(value).catch(() => {});
                      setCopied(true);
                    }
                  }}
                >
                  <Show when={copied()} fallback={<CopyIcon />}>
                    <CheckIcon />
                  </Show>
                </TooltipTrigger>
                <TooltipContent>{copied() ? 'Copied' : 'Copy'}</TooltipContent>
              </Tooltip>
            </div>
            <div class="flex justify-end">
              <DialogClose data-variant="solid">Done</DialogClose>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.revoking() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeRevoke();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <div class="flex flex-col gap-4">
            <DialogTitle>Revoke {vm.revoking()?.name}?</DialogTitle>
            <DialogDescription>
              Agents and scripts that use it stop working at once.
            </DialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button
                data-variant="solid"
                disabled={vm.pending()}
                onClick={() => vm.confirmRevoke()}
              >
                Revoke
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
