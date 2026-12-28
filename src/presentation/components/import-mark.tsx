import { Show } from 'solid-js';

import { isAccountPresetId } from '../../domain/account/account-presets';
import { statementImporterFor } from '../../domain/statement/statement-importers';
import { BoltFilledIcon } from './icons';

type MarkedAccount = { readonly preset?: string | null; readonly currency: string };

// What the bolt beside an Account means, or undefined when Finn cannot read
// its history files.
export const importMarkLabel = ({ preset, currency }: MarkedAccount): string | undefined =>
  preset && isAccountPresetId(preset) && statementImporterFor({ preset, currency })
    ? 'Can import history'
    : undefined;

export function BoltMark(props: { label: string; class?: string }) {
  return (
    <span
      title={props.label}
      class={`relative flex shrink-0 ${props.class ?? 'text-(--ui-muted-foreground)'}`}
    >
      <BoltFilledIcon class="size-3.5" />
      <span class="sr-only">{props.label}</span>
    </span>
  );
}

// `class` sets the colour, for cards that have their own ink.
export function ImportMark(props: { account: MarkedAccount; class?: string }) {
  return (
    <Show when={importMarkLabel(props.account)}>
      {(label) => <BoltMark label={label()} class={props.class} />}
    </Show>
  );
}
