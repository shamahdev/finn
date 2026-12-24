import { Accordion } from '@ui-sdk/solid/accordion';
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
import { For, Show, createEffect, createSignal } from 'solid-js';

import type { CategoryKind } from '../../domain/category/category';
import { buildCategoryTree } from '../../domain/category/category-tree';
import { createCategoriesViewModel } from '../categories/categories.view-model';
import type { CategoryView } from '../categories/categories.view-model';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { FormMessage } from '../components/form-message';
import { TemplateCombobox } from '../components/template-combobox';
import { ChevronsDownIcon, ChevronsUpIcon, PlusIcon } from '../components/icons';
import { CategoryCard } from './category-card';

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
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="max-w-xl text-sm text-(--ui-muted-foreground)">
          Switch a Category off to hide it, and its Subcategories, from pickers. System categories
          cannot be renamed or deleted.
        </p>
        <Show when={vm.hasSubcategories()}>
          <Button class="h-9 rounded-full px-4 text-sm" onClick={() => vm.toggleAllOpen()}>
            <Show when={vm.allOpen()} fallback={<ChevronsDownIcon class="size-4" />}>
              <ChevronsUpIcon class="size-4" />
            </Show>
            {vm.allOpen() ? 'Collapse all' : 'Expand all'}
          </Button>
        </Show>
      </div>
      <For each={sections}>
        {(section) => (
          <section class="flex flex-col gap-3" aria-labelledby={`${section.kind}-heading`}>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 id={`${section.kind}-heading`} class="text-base font-semibold">
                {section.title}
              </h2>
              <form
                class="flex w-full items-start gap-2 sm:w-80"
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
            </div>
            <Accordion
              multiple
              value={vm.openOfKind(section.kind)}
              onValueChange={(next) => vm.setOpenOfKind(section.kind, next)}
              class="grid max-w-none items-start gap-3 border-t-0 sm:grid-cols-2 lg:grid-cols-3"
            >
              <For
                each={buildCategoryTree(vm.ofKind(section.kind))}
                keyed={(node) => node.category.id}
              >
                {(node) => <CategoryCard vm={vm} node={node()} />}
              </For>
            </Accordion>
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
            <TemplateCombobox
              ariaLabel="Parent Category"
              triggerLabel="Show parent categories"
              placeholder="Search categories..."
              emptyTitle="No matching category."
              value={moveTarget()}
              onValueChange={(next) => next && setMoveTarget(next)}
              groups={[
                {
                  label: 'Parent',
                  items: [
                    { value: topLevelSentinel, label: 'None (top-level Category)' },
                    ...vm
                      .parentChoicesForMoving()
                      .map((parent) => ({ value: parent.id, label: parent.name })),
                  ],
                },
              ]}
            />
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
                      excludeIds={[deleting().id]}
                      required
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
