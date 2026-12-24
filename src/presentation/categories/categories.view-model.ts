import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createMemo, createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import type { CategoryKind } from '../../domain/category/category';
import { suggestedSubcategories } from '../../domain/category/suggested-subcategories';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import {
  createCategory,
  removeCategory,
  updateCategoryHidden,
  updateCategoryName,
  updateCategoryParent,
} from './categories.functions';
import type { getCategories } from './categories.functions';

export type CategoryView = Awaited<ReturnType<typeof getCategories>>[number];

export function createCategoriesViewModel(categories: Accessor<ReadonlyArray<CategoryView>>) {
  const router = useRouter();
  const action = createFormAction();
  const [addingUnder, setAddingUnder] = createSignal<CategoryView | null>(null);
  const [moving, setMoving] = createSignal<CategoryView | null>(null);
  const [renaming, setRenaming] = createSignal<CategoryView | null>(null);
  const [deleting, setDeleting] = createSignal<CategoryView | null>(null);
  const [needsReplacement, setNeedsReplacement] = createSignal(false);

  // Categories whose Subcategories are shown in the grid.
  const [openIds, setOpenIds] = createSignal<ReadonlyArray<string>>([]);

  const refresh = (result: { ok: boolean }, message?: string) => {
    if (result.ok) {
      if (message) {
        toast.success(message);
      }
      void invalidateAppData(router);
    }
  };

  const ofKind = (kind: CategoryKind) => categories().filter((c) => c.kind === kind);

  const openable = createMemo(() => [
    ...new Set(categories().flatMap((c) => (c.parentId === null ? [] : [c.parentId]))),
  ]);
  const allOpen = () => openable().every((id) => openIds().includes(id));
  const toggleAllOpen = () => setOpenIds(allOpen() ? [] : openable());

  const idsOfKind = (kind: CategoryKind) => new Set<string>(ofKind(kind).map((c) => c.id));
  const openOfKind = (kind: CategoryKind) => {
    const ids = idsOfKind(kind);
    return openIds().filter((id) => ids.has(id));
  };
  const setOpenOfKind = (kind: CategoryKind, next: ReadonlyArray<string>) => {
    const ids = idsOfKind(kind);
    setOpenIds((current) => [...current.filter((id) => !ids.has(id)), ...next]);
  };
  // A new or moved Subcategory should be visible where it lands.
  const open = (id: string) =>
    setOpenIds((current) => (current.includes(id) ? current : [...current, id]));

  const add = (form: HTMLFormElement, kind: CategoryKind) => {
    const name = String(new FormData(form).get('name')).trim();
    return action.run(
      () => createCategory({ data: { name, kind, parentId: null } }),
      (result) => {
        if (result.ok) {
          form.reset();
        }
        refresh(result, 'Category added');
      },
    );
  };

  const startAddSubcategory = (parent: CategoryView) => {
    action.clear();
    setAddingUnder(parent);
  };
  const cancelAddSubcategory = () => {
    action.clear();
    setAddingUnder(null);
  };

  const confirmAddSubcategory = (name: string) => {
    const parent = addingUnder();
    if (!parent) {
      return;
    }
    return action.run(
      () =>
        createCategory({
          data: { name: name.trim(), kind: parent.kind, parentId: parent.id },
        }),
      (result) => {
        if (result.ok) {
          setAddingUnder(null);
          open(parent.id);
        }
        refresh(result, 'Subcategory added');
      },
    );
  };

  const suggestions = () => {
    const parent = addingUnder();
    return parent ? suggestedSubcategories(parent, categories()) : [];
  };

  // Waits for the refresh, so a suggestion is gone before it can be tapped twice.
  const addSuggestion = (name: string) => {
    const parent = addingUnder();
    if (!parent) {
      return;
    }
    return action.run(
      () => createCategory({ data: { name, kind: parent.kind, parentId: parent.id } }),
      async (result) => {
        if (result.ok) {
          open(parent.id);
          toast.success(`${name} added`);
          await invalidateAppData(router);
        }
      },
    );
  };

  const startMove = (category: CategoryView) => {
    action.clear();
    setMoving(category);
  };
  const cancelMove = () => {
    action.clear();
    setMoving(null);
  };

  const parentChoicesForMoving = () => {
    const category = moving();
    if (!category) {
      return [];
    }
    return ofKind(category.kind).filter((c) => c.parentId === null && c.id !== category.id);
  };

  const confirmMove = (parentId: string | null) => {
    const category = moving();
    if (!category) {
      return;
    }
    return action.run(
      () => updateCategoryParent({ data: { id: category.id, parentId } }),
      (result) => {
        if (result.ok) {
          setMoving(null);
          if (parentId !== null) {
            open(parentId);
          }
        }
        refresh(result, 'Category moved');
      },
    );
  };

  const startRename = (category: CategoryView) => {
    action.clear();
    setRenaming(category);
  };

  const cancelRename = () => {
    action.clear();
    setRenaming(null);
  };

  const confirmRename = (name: string) => {
    const category = renaming();
    if (!category) {
      return;
    }
    return action.run(
      () => updateCategoryName({ data: { id: category.id, name: name.trim() } }),
      (result) => {
        if (result.ok) {
          setRenaming(null);
        }
        refresh(result, 'Category renamed');
      },
    );
  };

  const setHidden = (category: CategoryView, hidden: boolean) =>
    action.run(
      () => updateCategoryHidden({ data: { id: category.id, hidden } }),
      (result) => refresh(result),
    );

  const startDelete = (category: CategoryView) => {
    action.clear();
    setNeedsReplacement(false);
    setDeleting(category);
  };

  const cancelDelete = () => {
    action.clear();
    setDeleting(null);
  };

  const replacements = () => {
    const category = deleting();
    return category ? ofKind(category.kind).filter((c) => c.id !== category.id) : [];
  };

  const confirmDelete = (replacementId: string | undefined) => {
    const category = deleting();
    if (!category) {
      return;
    }
    return action.run(
      () => removeCategory({ data: { id: category.id, replacementId } }),
      (result) => {
        if (!result.ok && result.code === 'ReplacementRequired') {
          action.clear();
          setNeedsReplacement(true);
          return;
        }
        if (result.ok) {
          setDeleting(null);
        }
        refresh(result, 'Category deleted');
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    ofKind,
    hasSubcategories: () => openable().length > 0,
    allOpen,
    toggleAllOpen,
    openOfKind,
    setOpenOfKind,
    add,
    addingUnder,
    startAddSubcategory,
    cancelAddSubcategory,
    confirmAddSubcategory,
    suggestions,
    addSuggestion,
    moving,
    startMove,
    cancelMove,
    parentChoicesForMoving,
    confirmMove,
    setHidden,
    renaming,
    startRename,
    cancelRename,
    confirmRename,
    deleting,
    needsReplacement,
    replacements,
    startDelete,
    cancelDelete,
    confirmDelete,
  };
}
