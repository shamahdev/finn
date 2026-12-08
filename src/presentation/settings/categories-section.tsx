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
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import { For, Show, createEffect, createSignal } from 'solid-js';

import type { CategoryKind } from '../../domain/category/category';
import { buildCategoryTree } from '../../domain/category/category-tree';
import { createCategoriesViewModel } from '../categories/categories.view-model';
import type { CategoryView } from '../categories/categories.view-model';
import { CategorySelect } from '../components/category-select';
import { FormMessage } from '../components/form-message';
import {
  CornerDownRightIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';

const sections: ReadonlyArray<{ kind: CategoryKind; title: string }> = [
  { kind: 'expense', title: 'Expense categories' },
  { kind: 'income', title: 'Income categories' },
];

const topLevelSentinel = '__top_level__';

export function CategoriesSection(props: { categories: ReadonlyArray<CategoryView> }) {
  const vm = createCategoriesViewModel(() => props.categories);
  const [moveTarget, setMoveTarget] = createSignal(topLevelSentinel);

  createEffect(
    () => vm.moving(),
    (target) => {
      if (target) {
        setMoveTarget(target.parentId ?? topLevelSentinel);
      }
    },
  );

  const dialogOpen = () =>
    Boolean(vm.deleting() || vm.renaming() || vm.addingUnder() || vm.moving());

  return (
    <div class="flex flex-col gap-8">
      <FormMessage error={dialogOpen() ? '' : vm.error()} />
      <For each={sections}>
        {(section) => (
          <section class="flex flex-col gap-3" aria-labelledby={`${section.kind}-heading`}>
            <h2 id={`${section.kind}-heading`} class="text-lg font-semibold">
              {section.title}
            </h2>
            <ul class="flex flex-col divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
              <For each={buildCategoryTree(vm.ofKind(section.kind))}>
                {(node) => (
                  <>
                    <li class="flex flex-wrap items-center gap-3 px-3 py-2.5">
                      <span
                        class={[
                          'flex min-w-0 flex-1 items-center gap-1.5',
                          { 'opacity-60': node.category.hidden },
                        ]}
                      >
                        <span class="truncate font-medium">{node.category.name}</span>
                        <Show when={node.category.system}>
                          <Tooltip toggleable>
                            <TooltipTrigger
                              aria-label="System category"
                              class="inline-flex size-5 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                            >
                              <LockIcon class="size-3.5" />
                            </TooltipTrigger>
                            <TooltipContent class="max-w-xs text-wrap">
                              System category. It can be hidden, and you can add Subcategories under
                              it.
                            </TooltipContent>
                          </Tooltip>
                        </Show>
                      </span>
                      <div class="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                        <Label class="flex items-center gap-2 text-sm">
                          Show in pickers
                          <Switch
                            checked={!node.category.hidden}
                            disabled={vm.pending()}
                            onCheckedChange={(shown) => void vm.setHidden(node.category, !shown)}
                          >
                            <SwitchThumb />
                          </Switch>
                        </Label>
                        <div class="flex flex-wrap items-center gap-2">
                          <Button
                            disabled={vm.pending()}
                            onClick={() => vm.startAddSubcategory(node.category)}
                          >
                            <PlusIcon />
                            Subcategory
                          </Button>
                          <Show when={!node.category.system}>
                            <Show when={node.children.length === 0}>
                              <Button
                                disabled={vm.pending()}
                                onClick={() => vm.startMove(node.category)}
                              >
                                Move
                              </Button>
                            </Show>
                            <Button
                              disabled={vm.pending()}
                              onClick={() => vm.startRename(node.category)}
                            >
                              <PencilIcon />
                              Rename
                            </Button>
                            <Button
                              disabled={vm.pending()}
                              onClick={() => vm.startDelete(node.category)}
                            >
                              <TrashIcon />
                              Delete
                            </Button>
                          </Show>
                        </div>
                      </div>
                    </li>
                    <For each={node.children}>
                      {(child) => (
                        <li class="flex flex-wrap items-center gap-3 bg-(--ui-muted)/30 py-2 pe-3 ps-8">
                          <span
                            class={[
                              'flex min-w-0 flex-1 items-center gap-1.5 text-sm',
                              { 'opacity-60': child.hidden || node.category.hidden },
                            ]}
                          >
                            <CornerDownRightIcon class="size-3.5 shrink-0 text-(--ui-muted-foreground)" />
                            <span class="truncate">{child.name}</span>
                            <Show when={!child.hidden && node.category.hidden}>
                              <span class="text-xs text-(--ui-muted-foreground)">
                                (parent hidden)
                              </span>
                            </Show>
                          </span>
                          <div class="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                            <Label class="flex items-center gap-2 text-sm">
                              Show in pickers
                              <Switch
                                checked={!child.hidden}
                                disabled={vm.pending()}
                                onCheckedChange={(shown) => void vm.setHidden(child, !shown)}
                              >
                                <SwitchThumb />
                              </Switch>
                            </Label>
                            <div class="flex items-center gap-2">
                              <Button disabled={vm.pending()} onClick={() => vm.startMove(child)}>
                                Move
                              </Button>
                              <Button disabled={vm.pending()} onClick={() => vm.startRename(child)}>
                                <PencilIcon />
                                Rename
                              </Button>
                              <Button disabled={vm.pending()} onClick={() => vm.startDelete(child)}>
                                <TrashIcon />
                                Delete
                              </Button>
                            </div>
                          </div>
                        </li>
                      )}
                    </For>
                  </>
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
        open={vm.addingUnder() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelAddSubcategory();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.confirmAddSubcategory(String(new FormData(event.currentTarget).get('name')));
            }}
          >
            <DialogTitle>Add Subcategory under {vm.addingUnder()?.name}</DialogTitle>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input required maxlength={50} placeholder="e.g. Coffee" />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                Add
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.moving() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelMove();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const nextParent = moveTarget() === topLevelSentinel ? null : moveTarget();
              void vm.confirmMove(nextParent);
            }}
          >
            <DialogTitle>Move {vm.moving()?.name}</DialogTitle>
            <Field>
              <FieldLabel>Parent Category</FieldLabel>
              <Select value={moveTarget()} onValueChange={(next) => next && setMoveTarget(next)}>
                <SelectTrigger class="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={topLevelSentinel}>None (top-level Category)</SelectItem>
                  <For each={vm.parentChoicesForMoving()}>
                    {(parent) => <SelectItem value={parent.id}>{parent.name}</SelectItem>}
                  </For>
                </SelectContent>
              </Select>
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

      <AlertDialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelDelete();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const replacement = new FormData(event.currentTarget).get('replacement');
              void vm.confirmDelete(replacement ? String(replacement) : undefined);
            }}
          >
            <AlertDialogTitle>Delete {vm.deleting()?.name}?</AlertDialogTitle>
            <Show
              when={vm.needsReplacement()}
              fallback={
                <AlertDialogDescription>
                  An unused Category is deleted right away, along with any Budget on it.
                </AlertDialogDescription>
              }
            >
              <AlertDialogDescription>
                Its Transactions and Subscriptions move to the Category you choose. Any Budget on it
                is deleted.
              </AlertDialogDescription>
              <Show when={vm.deleting()}>
                {(deleting) => (
                  <Field>
                    <FieldLabel>Move Transactions to</FieldLabel>
                    <CategorySelect
                      categories={props.categories}
                      kind={deleting().kind}
                      name="replacement"
                      excludeId={deleting().id}
                      required
                      placeholder="Choose a Category"
                    />
                  </Field>
                )}
              </Show>
            </Show>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose>Cancel</AlertDialogClose>
              <Button type="submit" data-variant="destructive" disabled={vm.pending()}>
                Delete
              </Button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
