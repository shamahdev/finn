import { FieldLabel } from '@ui-sdk/solid/field';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import type { ParentProps } from 'solid-js';

import { CircleHelpIcon } from './icons';

export function HelpTooltip(props: ParentProps<{ label: string }>) {
  return (
    <Tooltip toggleable>
      <TooltipTrigger
        aria-label={props.label}
        class="inline-flex size-5 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
      >
        <CircleHelpIcon class="size-3.5" />
      </TooltipTrigger>
      <TooltipContent class="max-w-xs text-wrap">{props.children}</TooltipContent>
    </Tooltip>
  );
}

export function FieldLabelWithHelp(props: { label: string; help: string }) {
  return (
    <div class="flex items-center gap-1.5">
      <FieldLabel>{props.label}</FieldLabel>
      <HelpTooltip label={`About ${props.label.toLowerCase()}`}>{props.help}</HelpTooltip>
    </div>
  );
}
