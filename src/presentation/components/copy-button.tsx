import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import { Show, createSignal } from 'solid-js';

import { CheckIcon, CopyIcon } from './icons';

export function CopyButton(props: { value: string; label: string }) {
  const [copied, setCopied] = createSignal(false);

  return (
    <Tooltip closeOnPress={false} onOpenChangeComplete={(open) => !open && setCopied(false)}>
      <TooltipTrigger
        aria-label={copied() ? 'Copied' : props.label}
        onClick={() => {
          void navigator.clipboard?.writeText(props.value).catch(() => {});
          setCopied(true);
        }}
      >
        <Show when={copied()} fallback={<CopyIcon />}>
          <CheckIcon />
        </Show>
      </TooltipTrigger>
      <TooltipContent>{copied() ? 'Copied' : 'Copy'}</TooltipContent>
    </Tooltip>
  );
}
