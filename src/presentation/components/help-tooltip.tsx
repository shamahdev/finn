import { FieldLabel } from '@ui-sdk/solid/field';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import type { ParentProps } from 'solid-js';

import { CircleHelpIcon } from './icons';

export function HelpTooltip(props: ParentProps<{ label: string }>) {
  return (
    <Tooltip toggleable>
      <TooltipTrigger
        aria-label={props.label}
        class="relative inline-flex size-6 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) before:absolute before:-inset-2.5 before:content-[''] hover:bg-(--ui-muted) hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) sm:before:inset-0"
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
