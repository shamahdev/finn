import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';

import type { BudgetItemView } from '../../domain/budget/budget-summary';
import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { deleteBudget, saveBudget } from './budgets.functions';

export type BudgetEditorState = {
  readonly name: string;
  // Null for all spending.
  readonly categoryId: string | null;
  readonly currency: Currency;
  readonly amount?: number;
  readonly lockedCategory: boolean;
};

export function createBudgetsViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [editor, setEditor] = createSignal<BudgetEditorState | null>(null);
  const [removing, setRemoving] = createSignal<BudgetItemView | null>(null);

  const openNew = (
    defaultCurrency: Currency,
    category?: { readonly categoryId: string; readonly name: string },
  ) => {
    setEditor({
      name: category?.name ?? '',
      categoryId: category?.categoryId ?? null,
      currency: defaultCurrency,
      lockedCategory: category !== undefined,
    });
  };

  const openEdit = (item: BudgetItemView) => {
    setEditor({
      name: item.name,
      categoryId: item.categoryId,
      currency: item.currency,
      amount: item.limit,
      lockedCategory: true,
    });
  };

  const closeEditor = () => setEditor(null);

  const submitBudget = (input: {
    name: string;
    categoryId: string | null;
    amount: number;
    currency: Currency;
    effectiveFrom: string;
  }) =>
    action.run(
      () => saveBudget({ data: input }),
      (result) => {
        if (result.ok) {
          setEditor(null);
          toast.success('Budget saved');
          void invalidateAppData(router);
        }
      },
    );

  const startRemove = (item: BudgetItemView) => setRemoving(item);
  const cancelRemove = () => setRemoving(null);

  const confirmRemove = (effectiveFrom: string) => {
    const target = removing();
    if (!target) {
      return;
    }
    return action.run(
      () => deleteBudget({ data: { categoryId: target.categoryId, effectiveFrom } }),
      (result) => {
        if (result.ok) {
          setRemoving(null);
          toast.success('Budget removed');
          void invalidateAppData(router);
        }
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    editor,
    openNew,
    openEdit,
    closeEditor,
    submitBudget,
    removing,
    startRemove,
    cancelRemove,
    confirmRemove,
  };
}
