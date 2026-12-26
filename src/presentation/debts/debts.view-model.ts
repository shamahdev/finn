import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import {
  afterPayment,
  dayOfMonth,
  defaultDueDate,
  installmentAmount,
  installmentDueDates,
  minimumDue,
  takesPartPayments,
} from '../../domain/debt/debt-terms';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import type { getBillsPage } from '../bills/bills.functions';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import { createDebt, payDebtInstallment, removeDebt, updateDebt } from './debts.functions';

export type DebtsPageData = Awaited<ReturnType<typeof getBillsPage>>['debts'];
export type DebtView = DebtsPageData['view']['debts'][number];
export type InstallmentView = DebtView['installments'][number];
export type RepaymentKind = 'monthly' | 'one-time';
export type PayPart = 'full' | 'minimum' | 'other';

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
  const [sheetOpen, setSheetOpen] = createSignal(false);
  // The Debt being edited, or null while adding one.
  const [edited, setEdited] = createSignal<DebtView | null>(null);
  const [paying, setPaying] = createSignal<{ debt: DebtView; installment: InstallmentView } | null>(
    null,
  );
  const [payPart, setPayPart] = createSignal<PayPart>('full');
  const [otherAmount, setOtherAmount] = createSignal<number | null>(null);
  const [deleting, setDeleting] = createSignal<DebtView | null>(null);
  const [lenderId, setLenderId] = createSignal<string | null>(null);
  const [repaymentKind, setRepaymentKind] = createSignal<RepaymentKind>('monthly');
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [amount, setAmount] = createSignal<number | null>(null);
  // What the amount field shows when the sheet opens.
  const [initialAmount, setInitialAmount] = createSignal<number | undefined>(undefined);
  const [minimumPercent, setMinimumPercent] = createSignal<number | null>(null);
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

  const paidInstallments = () => edited()?.installments.filter((i) => i.paidBy !== null) ?? [];
  const lastPaidNumber = () => Math.max(0, ...paidInstallments().map((i) => i.number));

  // What Finn will record, in words, once every field it depends on is filled.
  const repaymentSummary = () => {
    const each = amount();
    const from = start();
    if (!each || !from) {
      return null;
    }
    if (repaymentKind() === 'one-time') {
      const due = dueDate();
      const percent = minimumPercent();
      if (!due) {
        return null;
      }
      return percent === null
        ? `You pay ${formatMoney(each, currency())} on ${longDate(due)}.`
        : `You owe ${formatMoney(each, currency())} on ${longDate(due)} and pay at least ${percent}% of it. The rest moves to the next month.`;
    }
    const day = dueDay();
    const months = tenor();
    if (!day || !months) {
      return null;
    }
    const dates = installmentDueDates(from, day, months);
    const first = longDate(dates[0] ?? from);
    if (paidInstallments().length > 0) {
      return `The ${paidInstallments().length} paid Installments stay as they are. The last payment is on ${longDate(dates.at(-1) ?? from)}.`;
    }
    return months === 1
      ? `You pay ${formatMoney(each, currency())} on ${first}.`
      : `You pay ${formatMoney(each, currency())} a month, ${months} times, from ${first} to ${longDate(dates.at(-1) ?? from)}. Total: ${formatMoney(each * months, currency())}.`;
  };

  const openAdd = () => {
    action.clear();
    setEdited(null);
    setInitialAmount(undefined);
    setMinimumPercent(null);
    setLenderId(null);
    setRepaymentKind('monthly');
    setCurrency('IDR');
    setAmount(null);
    setTenor(3);
    setStart(page().today);
    setOwnDueDay(undefined);
    setOwnDueDate(undefined);
    setDisbursedTo(null);
    setSheetOpen(true);
  };

  const openEdit = (debt: DebtView) => {
    const next = debt.installments.find((i) => i.paidBy === null);
    const last = debt.installments.at(-1)?.dueDate ?? debt.start;
    const each = installmentAmount(debt);
    action.clear();
    setEdited(debt);
    setLenderId(debt.lender.preset);
    setRepaymentKind(takesPartPayments(debt) ? 'one-time' : 'monthly');
    setCurrency(debt.currency);
    setAmount(each ?? null);
    setInitialAmount(each);
    setMinimumPercent(debt.minimumPercent);
    setTenor(debt.tenor);
    setStart(debt.start);
    setOwnDueDay(debt.dueDay);
    // A paid-off card's next statement is due a month after the last one.
    setOwnDueDate(next?.dueDate ?? installmentDueDates(last, debt.dueDay, 1)[0] ?? last);
    setDisbursedTo(null);
    setSheetOpen(true);
  };

  const refresh = (message: string) => async (result: { ok: boolean }) => {
    if (result.ok) {
      setSheetOpen(false);
      setPaying(null);
      setDeleting(null);
      toast.success(message);
      await invalidateAppData(router);
    }
  };

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const accountId = disbursedTo();
    const terms = {
      lender: { preset: lenderId() ?? '' },
      label: String(data.get('label') ?? '').trim() || null,
      currency: currency(),
      amount: readMinorUnits(data, 'amount', currency()),
      start: String(data.get('start')),
      repayment:
        repaymentKind() === 'one-time'
          ? {
              kind: 'one-time' as const,
              dueDate: String(data.get('dueDate')),
              minimumPercent: Number(data.get('minimumPercent') ?? '') || null,
            }
          : {
              kind: 'monthly' as const,
              tenor: Number(data.get('tenor')),
              dueDay: Number(data.get('dueDay')),
            },
    };
    const debt = edited();
    if (debt) {
      return action.run(
        () => updateDebt({ data: { id: debt.id, ...terms } }),
        refresh('Debt updated'),
      );
    }
    return action.run(
      () =>
        createDebt({
          data: {
            ...terms,
            disbursement:
              accountId === null
                ? null
                : { accountId, amount: readMinorUnits(data, 'received', currency()) },
          },
        }),
      refresh('Debt added'),
    );
  };

  const payMinimum = () => {
    const current = paying();
    if (!current) {
      return null;
    }
    const minimum = minimumDue(current.debt, current.installment.dueDate);
    // Paying the minimum is only a choice of its own when it is less than the total.
    return minimum !== null && minimum > 0 && minimum < current.installment.amount ? minimum : null;
  };

  const payAmount = () => {
    const full = paying()?.installment.amount ?? 0;
    switch (payPart()) {
      case 'full':
        return full;
      case 'minimum':
        return payMinimum() ?? full;
      case 'other':
        return otherAmount();
    }
  };

  // What a payment below the full amount leaves, in words.
  const paySummary = () => {
    const current = paying();
    const part = payAmount();
    if (!current || !part || part >= current.installment.amount) {
      return null;
    }
    const { debt, installment } = current;
    const { rest, dueDate: restDue } = afterPayment(debt, installment, part);
    const left = formatMoney(rest, debt.currency);
    if (restDue !== installment.dueDate) {
      return `${left} is left, due ${longDate(restDue)}.`;
    }
    const minimum = payMinimum();
    return minimum === null
      ? `${left} is left, still due ${longDate(restDue)}.`
      : `${left} is left, still due ${longDate(restDue)}. Pay ${formatMoney(minimum - part, debt.currency)} more by then to meet the minimum.`;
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
            amount: payAmount() ?? 0,
          },
        }),
      refresh('Payment recorded'),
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
    sheetOpen,
    edited,
    hasPayments: () => paidInstallments().length > 0,
    lastPaidNumber,
    openAdd,
    openEdit,
    closeSheet: () => setSheetOpen(false),
    lenderId,
    setLenderId,
    repaymentKind,
    setRepaymentKind,
    currency,
    // The amount field starts empty again in the new currency.
    setCurrency: (next: Currency) => {
      setCurrency(next);
      setAmount(null);
      setInitialAmount(undefined);
    },
    initialAmount,
    minimumPercent,
    setMinimumPercent,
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
    payPart,
    setPayPart,
    setOtherAmount,
    payMinimum,
    paySummary,
    openPay: (debt: DebtView, installment: InstallmentView) => {
      action.clear();
      setPayPart('full');
      setOtherAmount(null);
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
