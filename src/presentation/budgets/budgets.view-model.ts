import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';

import type { BudgetItemView } from '../../domain/budget/budget-summary';
import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
import { deleteBudget, saveBudget } from './budgets.functions';

export type BudgetEditorState = {
  readonly categoryId: string;
  readonly currency: Currency;
  readonly amount?: number;
  readonly lockedCategory: boolean;
};

export function createBudgetsViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [editor, setEditor] = createSignal<BudgetEditorState | null>(null);
  const [removing, setRemoving] = createSignal<BudgetItemView | null>(null);

  const openNew = (defaultCurrency: Currency, categoryId = '') => {
    setEditor({
      categoryId,
      currency: defaultCurrency,
      lockedCategory: categoryId !== '',
    });
  };

  const openEdit = (item: BudgetItemView) => {
    setEditor({
      categoryId: item.categoryId,
      currency: item.currency,
      amount: item.limit,
      lockedCategory: true,
    });
  };

  const closeEditor = () => setEditor(null);

  const submitBudget = (input: {
    categoryId: string;
    amount: number;
    currency: Currency;
    effectiveFrom: string;
  }) =>
    action.run(
      () => saveBudget({ data: input }),
      async (result) => {
        if (result.ok) {
          setEditor(null);
          toast.success('Budget saved');
          await router.invalidate();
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
      async (result) => {
        if (result.ok) {
          setRemoving(null);
          toast.success('Budget removed');
          await router.invalidate();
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
