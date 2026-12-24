import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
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
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { FormMessage } from '../components/form-message';
import {
  CornerDownRightIcon,
  LockIcon,
  MoreHorizontalIcon,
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
            <h2 id={`${section.kind}-heading`} class="text-base font-semibold">
              {section.title}
            </h2>
            <ul class="flex flex-col divide-y divide-(--ui-border) overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
              <For each={buildCategoryTree(vm.ofKind(section.kind))}>
                {(node) => (
                  <>
                    <li class="flex items-center gap-3 px-4 py-3">
                      <span
                        class={[
                          'flex min-w-0 flex-1 items-center gap-1.5',
                          { 'opacity-60': node.category.hidden },
                        ]}
                      >
                        <span class="truncate text-sm font-semibold">{node.category.name}</span>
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
                      <div class="flex shrink-0 items-center gap-2">
                        <Label class="flex items-center gap-2 text-xs text-(--ui-muted-foreground)">
                          <span class="hidden sm:inline">Show</span>
                          <Switch
                            aria-label={`Show ${node.category.name} in pickers`}
                            checked={!node.category.hidden}
                            disabled={vm.pending()}
                            onCheckedChange={(shown) => void vm.setHidden(node.category, !shown)}
                          >
                            <SwitchThumb />
                          </Switch>
                        </Label>
                        <Menu>
                          <MenuTrigger
                            aria-label={`Actions for ${node.category.name}`}
                            disabled={vm.pending()}
                            class="flex size-8 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                          >
                            <MoreHorizontalIcon class="size-4" />
                          </MenuTrigger>
                          <MenuContent align="end">
                            <MenuItem onSelect={() => vm.startAddSubcategory(node.category)}>
                              <MenuItemIcon>
                                <PlusIcon />
                              </MenuItemIcon>
                              Add subcategory
                            </MenuItem>
                            <Show when={!node.category.system}>
                              <Show when={node.children.length === 0}>
                                <MenuItem onSelect={() => vm.startMove(node.category)}>
                                  Move under category
                                </MenuItem>
                              </Show>
                              <MenuItem onSelect={() => vm.startRename(node.category)}>
                                <MenuItemIcon>
                                  <PencilIcon />
                                </MenuItemIcon>
                                Rename
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem
                                class="text-(--finn-danger)"
                                onSelect={() => vm.startDelete(node.category)}
                              >
                                <MenuItemIcon>
                                  <TrashIcon />
                                </MenuItemIcon>
                                Delete
                              </MenuItem>
                            </Show>
                          </MenuContent>
                        </Menu>
                      </div>
                    </li>
                    <For each={node.children}>
                      {(child) => (
                        <li class="flex items-center gap-3 bg-(--ui-background)/65 py-2.5 pe-4 ps-9">
                          <span
                            class={[
                              'flex min-w-0 flex-1 items-center gap-1.5 text-sm',
                              { 'opacity-60': child.hidden || node.category.hidden },
                            ]}
                          >
                            <CornerDownRightIcon class="size-3.5 shrink-0 text-(--ui-muted-foreground)" />
                            <span class="truncate font-medium">{child.name}</span>
                            <Show when={!child.hidden && node.category.hidden}>
                              <span class="text-xs text-(--ui-muted-foreground)">
                                (parent hidden)
                              </span>
                            </Show>
                          </span>
                          <div class="flex shrink-0 items-center gap-2">
                            <Label class="flex items-center gap-2 text-xs text-(--ui-muted-foreground)">
                              <span class="hidden sm:inline">Show</span>
                              <Switch
                                aria-label={`Show ${child.name} in pickers`}
                                checked={!child.hidden}
                                disabled={vm.pending()}
                                onCheckedChange={(shown) => void vm.setHidden(child, !shown)}
                              >
                                <SwitchThumb />
                              </Switch>
                            </Label>
                            <Menu>
                              <MenuTrigger
                                aria-label={`Actions for ${child.name}`}
                                disabled={vm.pending()}
                                class="flex size-8 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                              >
                                <MoreHorizontalIcon class="size-4" />
                              </MenuTrigger>
                              <MenuContent align="end">
                                <MenuItem onSelect={() => vm.startMove(child)}>Move</MenuItem>
                                <MenuItem onSelect={() => vm.startRename(child)}>
                                  <MenuItemIcon>
                                    <PencilIcon />
                                  </MenuItemIcon>
                                  Rename
                                </MenuItem>
                                <MenuSeparator />
                                <MenuItem
                                  class="text-(--finn-danger)"
                                  onSelect={() => vm.startDelete(child)}
                                >
                                  <MenuItemIcon>
                                    <TrashIcon />
                                  </MenuItemIcon>
                                  Delete
                                </MenuItem>
                              </MenuContent>
                            </Menu>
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
                  class="h-9 rounded-full bg-(--ui-surface) px-4"
                />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <Button
                type="submit"
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={vm.pending()}
              >
                <PlusIcon class="size-4" />
                Add
              </Button>
            </form>
          </section>
        )}
      </For>

      <ActionSheet
        open={vm.addingUnder() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelAddSubcategory();
          }
        }}
      >
        <Show when={vm.addingUnder()} keyed>
          {(parent) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void vm.confirmAddSubcategory(
                  String(new FormData(event.currentTarget).get('name')),
                );
              }}
            >
              <ActionSheetTitle>Add subcategory under {parent.name}</ActionSheetTitle>
              <Show when={vm.suggestions().length > 0}>
                <div
                  role="group"
                  aria-labelledby="suggested-subcategories"
                  class="flex flex-col gap-2"
                >
                  <span
                    id="suggested-subcategories"
                    class="text-xs font-medium text-(--ui-muted-foreground)"
                  >
                    Suggestions
                  </span>
                  <div class="flex flex-wrap gap-2">
                    <For each={vm.suggestions()}>
                      {(name) => (
                        <Button
                          class="h-8 rounded-full px-3 text-xs"
                          disabled={vm.pending()}
                          onClick={() => void vm.addSuggestion(name)}
                        >
                          <PlusIcon class="size-3.5" />
                          {name}
                        </Button>
                      )}
                    </For>
                  </div>
                </div>
              </Show>
              <Field name="name">
                <FieldLabel>Name</FieldLabel>
                <Input required maxlength={50} placeholder="e.g. Coffee" />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <FormMessage error={vm.error()} />
              <div class="flex justify-end gap-2 pt-1">
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm.pending()}
                >
                  Add
                </Button>
              </div>
            </form>
          )}
        </Show>
      </ActionSheet>

      <ActionSheet
        open={vm.moving() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelMove();
          }
        }}
      >
        <form
          class="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const nextParent = moveTarget() === topLevelSentinel ? null : moveTarget();
            void vm.confirmMove(nextParent);
          }}
        >
          <ActionSheetTitle>Move {vm.moving()?.name}</ActionSheetTitle>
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
          <div class="flex justify-end gap-2 pt-1">
            <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
            <Button
              type="submit"
              data-variant="solid"
              class="h-9 rounded-full px-4"
              disabled={vm.pending()}
            >
              Save
            </Button>
          </div>
        </form>
      </ActionSheet>

      <ActionSheet
        open={vm.renaming() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelRename();
          }
        }}
      >
        <Show when={vm.renaming()} keyed>
          {(category) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void vm.confirmRename(String(new FormData(event.currentTarget).get('name')));
              }}
            >
              <ActionSheetTitle>Rename {category.name}</ActionSheetTitle>
              <Field name="name">
                <FieldLabel>Name</FieldLabel>
                <Input required maxlength={50} defaultValue={category.name} />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <FormMessage error={vm.error()} />
              <div class="flex justify-end gap-2 pt-1">
                <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
                <Button
                  type="submit"
                  data-variant="solid"
                  class="h-9 rounded-full px-4"
                  disabled={vm.pending()}
                >
                  Save
                </Button>
              </div>
            </form>
          )}
        </Show>
      </ActionSheet>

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
                This category is in use. Choose another category to move its transactions and
                subscriptions to. Any budget on it will be removed.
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
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                type="submit"
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={vm.pending()}
              >
                Delete
              </Button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
