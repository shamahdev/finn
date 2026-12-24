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
import { createSalary, paySalaryNow, removeSalary, updateSalary } from './salaries.functions';
import type { getSalariesPage } from './salaries.functions';

type Page = Awaited<ReturnType<typeof getSalariesPage>>;
type SalariesFormContext = Pick<Page, 'accounts'>;
export type SalaryView = Page['salaries'][number];

export function createSalariesViewModel(
  page: Accessor<SalariesFormContext>,
  options?: { onSaved?: () => void },
) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<SalaryView | 'new' | null>(null);
  const [deleting, setDeleting] = createSignal<SalaryView | null>(null);
  const [payingEarly, setPayingEarly] = createSignal<SalaryView | null>(null);
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [moveWeekend, setMoveWeekend] = createSignal(true);

  const edited = () => {
    const current = editing();
    return current === 'new' ? null : current;
  };

  const accountChoices = () =>
    page().accounts.filter((a) => !a.archived || a.id === edited()?.accountId);

  const openNew = () => {
    action.clear();
    const defaultId = defaultAccountForKind(accountChoices(), 'income');
    const defaultCurrency =
      (defaultId ? accountChoices().find((a) => a.id === defaultId)?.currency : undefined) ?? 'IDR';
    setCurrency(defaultCurrency);
    setMoveWeekend(true);
    setEditing('new');
  };

  const openEdit = (salary: SalaryView) => {
    action.clear();
    setCurrency(salary.currency);
    setMoveWeekend(salary.moveWeekendToFriday);
    setEditing(salary);
  };

  const refresh = (message: string) => (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      setDeleting(null);
      setPayingEarly(null);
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
      currency: currency(),
      amount: readMinorUnits(data, 'amount', currency()),
      frequency: readFrequency(data),
      start: String(data.get('start')),
      end: end === '' ? null : end,
      moveWeekendToFriday: moveWeekend(),
    };
    const current = edited();
    return action.run(
      () =>
        current ? updateSalary({ data: { id: current.id, input } }) : createSalary({ data: input }),
      refresh(current ? 'Salary updated' : 'Salary added'),
    );
  };

  const confirmDelete = () => {
    const salary = deleting();
    if (!salary) {
      return;
    }
    return action.run(() => removeSalary({ data: { id: salary.id } }), refresh('Salary deleted'));
  };

  const payEarly = (form: HTMLFormElement) => {
    const salary = payingEarly();
    if (!salary) {
      return;
    }
    const amount = readMinorUnits(new FormData(form), 'amount', salary.currency);
    return action.run(
      () => paySalaryNow({ data: { id: salary.id, amount } }),
      refresh('Salary recorded'),
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    editing,
    edited,
    accountChoices,
    accountNamed: (id: string) => page().accounts.find((a) => a.id === id),
    currency,
    setCurrency,
    moveWeekend,
    setMoveWeekend,
    openNew,
    openEdit,
    closeEdit: () => {
      action.clear();
      setEditing(null);
    },
    save,
    payingEarly,
    openPayEarly: (salary: SalaryView) => {
      action.clear();
      setPayingEarly(salary);
    },
    closePayEarly: () => {
      action.clear();
      setPayingEarly(null);
    },
    payEarly,
    deleting,
    openDelete: (salary: SalaryView) => {
      action.clear();
      setDeleting(salary);
    },
    closeDelete: () => {
      action.clear();
      setDeleting(null);
    },
    confirmDelete,
  };
}
