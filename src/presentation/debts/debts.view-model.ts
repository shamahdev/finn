import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { dayOfMonth, defaultDueDate, installmentDueDates } from '../../domain/debt/debt-terms';
import { formatMoney } from '../../domain/money/amounts';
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

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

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
  const [amount, setAmount] = createSignal<number | null>(null);
  const [tenor, setTenor] = createSignal<number | null>(3);
  const [start, setStart] = createSignal<string | null>(null);
  // `undefined` until the User edits them, so they follow the start date.
  const [ownDueDay, setOwnDueDay] = createSignal<number | null | undefined>(undefined);
  const [ownDueDate, setOwnDueDate] = createSignal<string | null | undefined>(undefined);
  const [disbursedTo, setDisbursedTo] = createSignal<string | null>(null);

  const dueDay = () => {
    const own = ownDueDay();
    const from = start();
    return own === undefined ? (from && dayOfMonth(from)) || null : own;
  };
  const dueDate = () => {
    const own = ownDueDate();
    const from = start();
    return own === undefined ? from && defaultDueDate(from) : own;
  };

  // What Finn will record, in words, once every field it depends on is filled.
  const repaymentSummary = () => {
    const each = amount();
    const from = start();
    if (!each || !from) {
      return null;
    }
    if (repaymentKind() === 'one-time') {
      const due = dueDate();
      return due ? `You pay ${formatMoney(each, currency())} on ${longDate(due)}.` : null;
    }
    const day = dueDay();
    const months = tenor();
    if (!day || !months) {
      return null;
    }
    const dates = installmentDueDates(from, day, months);
    const first = longDate(dates[0] ?? from);
    return months === 1
      ? `You pay ${formatMoney(each, currency())} on ${first}.`
      : `You pay ${formatMoney(each, currency())} a month, ${months} times, from ${first} to ${longDate(dates.at(-1) ?? from)}. Total: ${formatMoney(each * months, currency())}.`;
  };

  const openAdd = () => {
    action.clear();
    setLenderId(null);
    setRepaymentKind('monthly');
    setCurrency('IDR');
    setAmount(null);
    setTenor(3);
    setStart(page().today);
    setOwnDueDay(undefined);
    setOwnDueDate(undefined);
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
    // The amount field starts empty again in the new currency.
    setCurrency: (next: Currency) => {
      setCurrency(next);
      setAmount(null);
    },
    setAmount,
    tenor,
    setTenor,
    start,
    setStart,
    dueDay,
    setDueDay: setOwnDueDay,
    dueDate,
    setDueDate: setOwnDueDate,
    repaymentSummary,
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
