import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readFrequency } from '../components/frequency-field';
import { readMinorUnits } from '../components/money-input';
import {
  createSubscription,
  endSubscriptionAfterNext,
  pauseSubscription,
  removeSubscription,
  updateSubscription,
} from './subscriptions.functions';
import type { getSubscriptionsPage } from './subscriptions.functions';

type Page = Awaited<ReturnType<typeof getSubscriptionsPage>>;
type SubscriptionsFormContext = Pick<Page, 'accounts' | 'categories'>;
export type SubscriptionView = Page['subscriptions'][number];
export type TaxKind = 'percent' | 'fixed';

export function createSubscriptionsViewModel(
  page: Accessor<SubscriptionsFormContext>,
  options?: { onSaved?: () => void },
) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<SubscriptionView | 'new' | null>(null);
  const [deleting, setDeleting] = createSignal<SubscriptionView | null>(null);
  const [ending, setEnding] = createSignal<SubscriptionView | null>(null);
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [taxKind, setTaxKind] = createSignal<TaxKind>('percent');

  const edited = () => {
    const current = editing();
    return current === 'new' ? null : current;
  };

  const accountChoices = () =>
    page().accounts.filter((a) => !a.archived || a.id === edited()?.accountId);
  const categoryChoices = () =>
    page().categories.filter(
      (c) => c.kind === 'expense' && (!c.hidden || c.id === edited()?.categoryId),
    );
  const accountNamed = (id: string) => page().accounts.find((a) => a.id === id);

  const openNew = () => {
    action.clear();
    const defaultId = defaultAccountForKind(accountChoices(), 'expense');
    const defaultCurrency =
      (defaultId ? accountChoices().find((a) => a.id === defaultId)?.currency : undefined) ?? 'IDR';
    setCurrency(defaultCurrency);
    setTaxKind('percent');
    setEditing('new');
  };

  const openEdit = (subscription: SubscriptionView) => {
    action.clear();
    setCurrency(subscription.currency);
    setTaxKind(subscription.tax.kind);
    setEditing(subscription);
  };

  const refresh = (message: string) => (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      setDeleting(null);
      setEnding(null);
      toast.success(message);
      options?.onSaved?.();
      void invalidateAppData(router);
    }
  };

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const end = String(data.get('end') ?? '');
    const input = {
      name: String(data.get('name')).trim(),
      accountId: String(data.get('accountId')),
      categoryId: String(data.get('categoryId')),
      currency: currency(),
      basePrice: readMinorUnits(data, 'basePrice', currency()),
      tax:
        taxKind() === 'percent'
          ? {
              kind: 'percent' as const,
              basisPoints: Math.round(Number(data.get('taxPercent') || 0) * 100),
            }
          : { kind: 'fixed' as const, amount: readMinorUnits(data, 'taxAmount', currency()) },
      frequency: readFrequency(data),
      start: String(data.get('start')),
      end: end === '' ? null : end,
    };
    const current = edited();
    return action.run(
      () =>
        current
          ? updateSubscription({ data: { id: current.id, input } })
          : createSubscription({ data: input }),
      refresh(current ? 'Subscription updated' : 'Subscription added'),
    );
  };

  const confirmDelete = () => {
    const subscription = deleting();
    if (!subscription) {
      return;
    }
    return action.run(
      () => removeSubscription({ data: { id: subscription.id } }),
      refresh('Subscription deleted'),
    );
  };

  const setPause = (subscription: SubscriptionView, until: string | null) =>
    action.run(
      () => pauseSubscription({ data: { id: subscription.id, until } }),
      refresh(until ? 'Subscription paused' : 'Subscription resumed'),
    );

  const confirmEndAfterNext = () => {
    const subscription = ending();
    if (!subscription) {
      return;
    }
    return action.run(
      () => endSubscriptionAfterNext({ data: { id: subscription.id } }),
      refresh('Subscription scheduled to end'),
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    editing,
    edited,
    accountChoices,
    categoryChoices,
    accountNamed,
    currency,
    setCurrency,
    taxKind,
    setTaxKind,
    openNew,
    openEdit,
    closeEdit: () => {
      action.clear();
      setEditing(null);
    },
    save,
    deleting,
    openDelete: (subscription: SubscriptionView) => {
      action.clear();
      setDeleting(subscription);
    },
    closeDelete: () => {
      action.clear();
      setDeleting(null);
    },
    confirmDelete,
    ending,
    openEndAfterNext: (subscription: SubscriptionView) => {
      action.clear();
      setEnding(subscription);
    },
    closeEndAfterNext: () => {
      action.clear();
      setEnding(null);
    },
    confirmEndAfterNext,
    setPause,
  };
}
