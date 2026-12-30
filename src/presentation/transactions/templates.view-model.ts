import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import type { getTransactionsPage } from './transactions.functions';
import { createTemplate, removeTemplate, updateTemplate } from './templates.functions';

type Page = Awaited<ReturnType<typeof getTransactionsPage>>;
export type TemplateView = Page['templates'][number];
export type TemplateKind = TemplateView['kind'];

// What the form starts with. A null id adds a new Template.
type TemplateDraft = {
  readonly id: string | null;
  readonly name: string;
  readonly kind: TemplateKind;
  readonly accountId: string | null;
  readonly categoryId?: string;
  readonly amount?: number;
  readonly note: string;
};

export function createTemplatesViewModel(page: Accessor<Pick<Page, 'accounts'>>) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<TemplateDraft | null>(null);
  const [deleting, setDeleting] = createSignal<TemplateView | null>(null);
  const [kind, setKind] = createSignal<TemplateKind>('expense');
  const [accountId, setAccountId] = createSignal<string | null>(null);

  const open = (draft: TemplateDraft) => {
    action.clear();
    setKind(draft.kind);
    setAccountId(draft.accountId);
    setEditing(draft);
  };

  const refresh = (message: string) => (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      setDeleting(null);
      toast.success(message);
      void invalidateAppData(router);
    }
  };

  const currency = (): Currency =>
    page().accounts.find((a) => a.id === accountId())?.currency ?? 'IDR';

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const id = editing()?.id ?? null;
    const input = {
      name: String(data.get('name')).trim(),
      kind: kind(),
      accountId: accountId() ?? '',
      categoryId: String(data.get('categoryId')),
      amount: readMinorUnits(data, 'amount', currency()),
      note: String(data.get('note') ?? '').trim(),
    };
    return action.run(
      () =>
        id === null ? createTemplate({ data: input }) : updateTemplate({ data: { id, input } }),
      refresh(id === null ? 'Template saved' : 'Template updated'),
    );
  };

  const confirmDelete = () => {
    const template = deleting();
    if (!template) {
      return;
    }
    return action.run(
      () => removeTemplate({ data: { id: template.id } }),
      refresh('Template deleted'),
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    editing,
    kind,
    setKind,
    accountId,
    setAccountId,
    currency,
    accountChoices: () =>
      page().accounts.filter((a) => !a.archived || a.id === editing()?.accountId),
    openNew: () =>
      open({
        id: null,
        name: '',
        kind: 'expense',
        accountId: defaultAccountForKind(page().accounts, 'expense'),
        note: '',
      }),
    openFrom: (source: Omit<TemplateDraft, 'id'>) => open({ ...source, id: null }),
    openEdit: (template: TemplateView) => open(template),
    closeEdit: () => {
      action.clear();
      setEditing(null);
    },
    save,
    deleting,
    openDelete: (template: TemplateView) => {
      action.clear();
      setDeleting(template);
    },
    closeDelete: () => {
      action.clear();
      setDeleting(null);
    },
    confirmDelete,
  };
}

export type TemplatesViewModel = ReturnType<typeof createTemplatesViewModel>;
