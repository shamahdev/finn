import { Button } from '@ui-sdk/solid/button';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Show } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { FormMessage } from './form-message';
import { XIcon } from './icons';

// A centered dialog, or a bottom sheet on small touch screens.
export function ActionSheet(
  props: ParentProps<{
    open: boolean;
    onOpenChange: (open: boolean) => void;
    // Spans the page, for sheets that hold a list.
    wide?: boolean;
    // False for a sheet that should not be dismissed by habit.
    closeButton?: boolean;
  }>,
) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange} presentation="auto">
      <DialogBackdrop />
      <DialogContent class={`action-sheet-content ${props.wide ? 'action-sheet-wide' : ''}`}>
        <div
          aria-hidden="true"
          class="mx-auto hidden h-1 w-10 shrink-0 rounded-full bg-(--ui-input) in-data-[presentation=sheet]:block"
        />
        <div class="min-h-0 flex-1 scroll-pt-14 scroll-pb-20 overflow-y-auto overscroll-contain">
          {props.children}
        </div>
        {/* Last in the page, so opening the sheet focuses its first field instead. */}
        <Show when={props.closeButton !== false}>
          <DialogClose
            aria-label="Close"
            class="absolute end-5 top-6 z-20 flex size-9 items-center justify-center rounded-full border-0 bg-(--ui-muted) p-0 text-(--ui-muted-foreground) hover:text-(--ui-foreground) in-data-[presentation=sheet]:top-7 sm:end-6"
          >
            <XIcon class="size-4" />
          </DialogClose>
        </Show>
      </DialogContent>
    </Dialog>
  );
}

// The title of a form. It stays in view while the sheet scrolls.
export function ActionSheetHeader(props: ParentProps) {
  return (
    <div class="sticky top-0 z-10 flex min-h-9 items-center bg-(--ui-surface) pe-12">
      <DialogTitle class="min-w-0 break-words">{props.children}</DialogTitle>
    </div>
  );
}

// The submit button of a form. It stays in view while the sheet scrolls, with
// any error right above it.
export function ActionSheetSubmit(props: ParentProps<{ error: string; disabled?: boolean }>) {
  return (
    <div class="sticky -bottom-px z-10 flex flex-col gap-3 bg-(--ui-surface) pt-2 pb-px">
      <FormMessage error={props.error} />
      <Button
        type="submit"
        data-variant="solid"
        class="h-11 w-full rounded-full"
        disabled={props.disabled}
      >
        {props.children}
      </Button>
    </div>
  );
}

export {
  DialogClose as ActionSheetClose,
  DialogDescription as ActionSheetDescription,
  DialogTitle as ActionSheetTitle,
};
