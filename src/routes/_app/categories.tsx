import { createFileRoute } from '@tanstack/solid-router';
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
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import { For, Show } from 'solid-js';

import type { CategoryKind } from '../../domain/category/category';
import { getCategories } from '../../presentation/categories/categories.functions';
import { createCategoriesViewModel } from '../../presentation/categories/categories.view-model';
import { FormMessage } from '../../presentation/components/form-message';
import { LockIcon, PencilIcon, PlusIcon, TrashIcon } from '../../presentation/components/icons';

export const Route = createFileRoute('/_app/categories')({
  head: () => ({ meta: [{ title: 'Categories · Finn' }] }),
  loader: () => getCategories(),
  component: Categories,
});

const sections: ReadonlyArray<{ kind: CategoryKind; title: string }> = [
  { kind: 'expense', title: 'Expense categories' },
  { kind: 'income', title: 'Income categories' },
];

function Categories() {
  const vm = createCategoriesViewModel(Route.useLoaderData());

  return (
    <div class="flex flex-col gap-8">
      <h1 class="text-2xl font-semibold">Categories</h1>
      <FormMessage error={vm.deleting() || vm.renaming() ? '' : vm.error()} />
      <For each={sections}>
        {(section) => (
          <section class="flex flex-col gap-3" aria-labelledby={`${section.kind}-heading`}>
            <h2 id={`${section.kind}-heading`} class="text-lg font-semibold">
              {section.title}
            </h2>
            <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
              <For each={vm.ofKind(section.kind)}>
                {(category) => (
                  <li class="flex flex-wrap items-center gap-3 px-3 py-2">
                    <span
                      class={[
                        'flex flex-1 items-center gap-1.5',
                        { 'opacity-60': category.hidden },
                      ]}
                    >
                      <span>{category.name}</span>
                      <Show when={category.system}>
                        <Tooltip toggleable>
                          <TooltipTrigger
                            aria-label="System category"
                            class="inline-flex size-5 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                          >
                            <LockIcon class="size-3.5" />
                          </TooltipTrigger>
                          <TooltipContent class="max-w-xs text-wrap">
                            System category. It can be hidden, not deleted.
                          </TooltipContent>
                        </Tooltip>
                      </Show>
                    </span>
                    <label class="flex items-center gap-2 text-sm">
                      Show in pickers
                      <Switch
                        checked={!category.hidden}
                        disabled={vm.pending()}
                        onCheckedChange={(shown) => void vm.setHidden(category, !shown)}
                      >
                        <SwitchThumb />
                      </Switch>
                    </label>
                    <Show when={!category.system}>
                      <Button disabled={vm.pending()} onClick={() => vm.startRename(category)}>
                        <PencilIcon />
                        Rename
                      </Button>
                      <Button disabled={vm.pending()} onClick={() => vm.startDelete(category)}>
                        <TrashIcon />
                        Delete
                      </Button>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
            <form
              class="flex items-start gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void vm.add(event.currentTarget, section.kind);
              }}
            >
              <Field name="name" class="flex-1">
                <Input
                  required
                  maxlength={50}
                  aria-label={`New ${section.kind} category`}
                  placeholder={`New ${section.kind} category`}
                />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <Button type="submit" disabled={vm.pending()}>
                <PlusIcon />
                Add
              </Button>
            </form>
          </section>
        )}
      </For>

      <Dialog
        open={vm.renaming() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelRename();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.confirmRename(String(new FormData(event.currentTarget).get('name')));
            }}
          >
            <DialogTitle>Rename {vm.renaming()?.name}</DialogTitle>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input required maxlength={50} defaultValue={vm.renaming()?.name} />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelDelete();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const replacement = new FormData(event.currentTarget).get('replacement');
              void vm.confirmDelete(replacement ? String(replacement) : undefined);
            }}
          >
            <DialogTitle>Delete {vm.deleting()?.name}?</DialogTitle>
            <Show
              when={vm.needsReplacement()}
              fallback={
                <DialogDescription>An unused Category is deleted right away.</DialogDescription>
              }
            >
              <DialogDescription>
                Its Transactions move to the Category you choose.
              </DialogDescription>
              <Field>
                <FieldLabel>Move Transactions to</FieldLabel>
                <Select name="replacement" required placeholder="Choose a Category">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={vm.replacements()}>
                      {(replacement) => (
                        <SelectItem value={replacement.id}>{replacement.name}</SelectItem>
                      )}
                    </For>
                  </SelectContent>
                </Select>
              </Field>
            </Show>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                Delete
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
