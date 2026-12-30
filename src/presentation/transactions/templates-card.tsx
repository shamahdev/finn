import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { For, Show } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { FormMessage } from '../components/form-message';
import { MoreHorizontalIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons';
import { usePrivacy } from '../components/privacy-context';
import type { TemplatesViewModel, TemplateView } from './templates.view-model';

// Pressing a Template opens the record form with everything but the date filled in.
export function TemplatesCard(props: {
  vm: TemplatesViewModel;
  templates: ReadonlyArray<TemplateView>;
  currencyOf: (accountId: string) => Currency;
  onUse: (template: TemplateView) => void;
}) {
  const privacy = usePrivacy();
  const amountOf = (template: TemplateView) =>
    privacy.mask(
      `${template.kind === 'income' ? '+' : '-'}${formatMoney(template.amount, props.currencyOf(template.accountId))}`,
    );

  return (
    <section aria-labelledby="templates-heading" class="finn-card flex min-w-0 flex-col">
      <div class="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <h2 id="templates-heading" class="text-sm font-semibold">
          Templates
        </h2>
        <Button
          data-variant="ghost"
          class="-me-2 h-8 rounded-full px-3 text-xs"
          onClick={() => props.vm.openNew()}
        >
          <PlusIcon class="size-3.5" />
          New
        </Button>
      </div>
      <Show
        when={props.templates.length > 0}
        fallback={
          <p class="px-4 pb-4 text-xs text-(--ui-muted-foreground)">
            Save an expense or income you repeat. Next time, pick it and set the date.
          </p>
        }
      >
        <ul class="flex flex-col divide-y divide-(--ui-border) border-t border-(--ui-border)">
          <For each={props.templates}>
            {(template) => (
              <li class="flex items-center gap-1 pe-2.5">
                <button
                  type="button"
                  aria-label={`Record ${template.name}`}
                  onClick={() => props.onUse(template)}
                  class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-3 px-4 py-2 text-start text-sm transition-colors hover:bg-(--ui-background)/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--ui-ring-border)"
                >
                  <span class="truncate font-medium">{template.name}</span>
                  <span
                    class={`money shrink-0 ${template.kind === 'income' ? 'text-(--finn-positive)' : ''}`}
                  >
                    {amountOf(template)}
                  </span>
                </button>
                <Menu>
                  <MenuTrigger
                    aria-label={`Actions for ${template.name}`}
                    class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                  >
                    <MoreHorizontalIcon class="size-4" />
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuItem onSelect={() => props.vm.openEdit(template)}>
                      <MenuItemIcon>
                        <PencilIcon />
                      </MenuItemIcon>
                      Edit
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem
                      class="text-(--finn-danger)"
                      onSelect={() => props.vm.openDelete(template)}
                    >
                      <MenuItemIcon>
                        <TrashIcon />
                      </MenuItemIcon>
                      Delete
                    </MenuItem>
                  </MenuContent>
                </Menu>
              </li>
            )}
          </For>
        </ul>
      </Show>

      <AlertDialog
        open={props.vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            props.vm.closeDelete();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Delete this Template?</AlertDialogTitle>
            <AlertDialogDescription>Transactions you recorded from it stay.</AlertDialogDescription>
            <FormMessage error={props.vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={props.vm.pending()}
                onClick={() => props.vm.confirmDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
