import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import type { Currency } from '../../domain/money/amounts';
import type { getBillsPage } from '../bills/bills.functions';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import { createDebt, payDebtInstallment, removeDebt } from './debts.functions';

export type DebtsPageData = Awaited<ReturnType<typeof getBillsPage>>['debts'];
export type DebtView = DebtsPageData['view']['debts'][number];
export type InstallmentView = DebtView['installments'][number];
export type RepaymentKind = 'monthly' | 'one-time';

export function createDebtsViewModel(page: Accessor<DebtsPageData>) {
  const router = useRouter();
  const action = createFormAction();
  const [adding, setAdding] = createSignal(false);
  const [paying, setPaying] = createSignal<{ debt: DebtView; installment: InstallmentView } | null>(
    null,
  );
  const [deleting, setDeleting] = createSignal<DebtView | null>(null);
  const [lenderId, setLenderId] = createSignal<string | null>(null);
  const [repaymentKind, setRepaymentKind] = createSignal<RepaymentKind>('monthly');
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [disbursedTo, setDisbursedTo] = createSignal<string | null>(null);

  const openAdd = () => {
    action.clear();
    setLenderId(null);
    setRepaymentKind('monthly');
    setCurrency('IDR');
    setDisbursedTo(null);
    setAdding(true);
  };

  const refresh = (message: string) => async (result: { ok: boolean }) => {
    if (result.ok) {
      setAdding(false);
      setPaying(null);
      setDeleting(null);
      toast.success(message);
      await invalidateAppData(router);
    }
  };

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const accountId = disbursedTo();
    return action.run(
      () =>
        createDebt({
          data: {
            lender: { preset: lenderId() ?? '' },
            label: String(data.get('label') ?? '').trim() || null,
            currency: currency(),
            amount: readMinorUnits(data, 'amount', currency()),
            start: String(data.get('start')),
            repayment:
              repaymentKind() === 'one-time'
                ? { kind: 'one-time', dueDate: String(data.get('dueDate')) }
                : {
                    kind: 'monthly',
                    tenor: Number(data.get('tenor')),
                    dueDay: Number(data.get('dueDay')),
                  },
            disbursement:
              accountId === null
                ? null
                : { accountId, amount: readMinorUnits(data, 'received', currency()) },
          },
        }),
      refresh('Debt added'),
    );
  };

  const pay = (form: HTMLFormElement) => {
    const current = paying();
    if (!current) {
      return;
    }
    const data = new FormData(form);
    return action.run(
      () =>
        payDebtInstallment({
          data: {
            installmentId: current.installment.id,
            accountId: String(data.get('accountId')),
            date: String(data.get('date')),
          },
        }),
      refresh('Installment paid'),
    );
  };

  const confirmDelete = () => {
    const debt = deleting();
    if (!debt) {
      return;
    }
    return action.run(() => removeDebt({ data: { id: debt.id } }), refresh('Debt deleted'));
  };

  return {
    pending: action.pending,
    error: action.error,
    usableAccounts: () => page().accounts.filter((a) => !a.archived),
    adding,
    openAdd,
    closeAdd: () => setAdding(false),
    lenderId,
    setLenderId,
    repaymentKind,
    setRepaymentKind,
    currency,
    setCurrency,
    disbursedTo,
    setDisbursedTo,
    save,
    paying,
    openPay: (debt: DebtView, installment: InstallmentView) => {
      action.clear();
      setPaying({ debt, installment });
    },
    closePay: () => setPaying(null),
    pay,
    deleting,
    openDelete: (debt: DebtView) => {
      action.clear();
      setDeleting(debt);
    },
    closeDelete: () => setDeleting(null),
    confirmDelete,
  };
}
