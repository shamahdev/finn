import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@ui-sdk/solid/drawer';
import type { ParentProps } from 'solid-js';

export function ActionSheet(
  props: ParentProps<{
    open: boolean;
    onOpenChange: (open: boolean) => void;
    class?: string;
  }>,
) {
  return (
    <Drawer open={props.open} onOpenChange={props.onOpenChange} side="bottom">
      <DrawerBackdrop />
      <DrawerContent class={`action-sheet-content ${props.class ?? ''}`}>
        <div aria-hidden="true" class="mx-auto h-1 w-10 shrink-0 rounded-full bg-(--ui-input)" />
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">{props.children}</div>
      </DrawerContent>
    </Drawer>
  );
}

export {
  DrawerClose as ActionSheetClose,
  DrawerDescription as ActionSheetDescription,
  DrawerTitle as ActionSheetTitle,
};
