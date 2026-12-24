import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createMemo, createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { isAccountColor, isAccountIcon } from '../../domain/account/account-presets';
import { installmentAmount, lenderPreset } from '../../domain/debt/debt-terms';
import type { LenderPreset } from '../../domain/debt/debt-terms';
import type { Currency } from '../../domain/money/amounts';
import type { getBillsPage } from '../bills/bills.functions';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import { createDebt, payDebtInstallment, removeDebt } from './debts.functions';

export type DebtsPageData = Awaited<ReturnType<typeof getBillsPage>>['debts'];
export type DebtView = DebtsPageData['view']['debts'][number];
export type InstallmentView = DebtView['installments'][number];
type FeeKind = 'percent' | 'fixed';
export type DebtEntryMode = 'monthly' | 'terms';

const custom: LenderPreset = {
  id: 'custom',
  name: '',
  kind: 'person',
  color: '#475569',
  monthlyRateBasisPoints: 0,
  adminFee: { kind: 'fixed', amount: 0 },
  monthlyFee: 0,
  tenors: [1, 3, 6, 12],
};

const percentToBasisPoints = (value: FormDataEntryValue | null) =>
  Math.round(Number(value || 0) * 100);

export function createDebtsViewModel(page: Accessor<DebtsPageData>) {
  const router = useRouter();
  const action = createFormAction();
  const [adding, setAdding] = createSignal(false);
  const [paying, setPaying] = createSignal<{ debt: DebtView; installment: InstallmentView } | null>(
    null,
  );
  const [deleting, setDeleting] = createSignal<DebtView | null>(null);
  const [lenderId, setLenderId] = createSignal('spaylater');
  const [entryMode, setEntryMode] = createSignal<DebtEntryMode>('monthly');
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [principal, setPrincipal] = createSignal<number | null>(null);
  const [ratePercent, setRatePercent] = createSignal<number | null>(null);
  const [tenor, setTenor] = createSignal<number | null>(null);
  const [monthlyFee, setMonthlyFee] = createSignal<number | null>(null);
  const [feeKind, setFeeKind] = createSignal<FeeKind>('percent');

  // The terms the form starts from: the chosen preset's, or zeros for a custom Lender.
  const terms = createMemo(() => lenderPreset(lenderId()) ?? custom);

  const chooseLender = (id: string) => {
    const preset = lenderPreset(id) ?? custom;
    setLenderId(id);
    // The form remounts its amount fields, so they start empty again.
    setPrincipal(null);
    setRatePercent(preset.monthlyRateBasisPoints / 100);
    setTenor(preset.tenors[0] ?? 1);
    setMonthlyFee(preset.monthlyFee);
    setFeeKind(preset.adminFee.kind);
  };

  const suggestedInstallment = createMemo(() => {
    const amount = principal();
    const months = tenor();
    if (!amount || !months) {
      return null;
    }
    return installmentAmount({
      principal: amount,
      monthlyRateBasisPoints: Math.round((ratePercent() ?? 0) * 100),
      tenor: months,
      monthlyFee: monthlyFee() ?? 0,
    });
  });

  // New objects when the inputs change, so a keyed <Show> remounts the fields
  // with fresh defaults.
  const formTerms = createMemo(() => {
    const current = terms();
    return {
      currency: currency(),
      terms: current,
      feePercent: current.adminFee.kind === 'percent' ? current.adminFee.basisPoints / 100 : 0,
      feeAmount: current.adminFee.kind === 'fixed' ? current.adminFee.amount : 0,
    };
  });
  const installmentDefault = createMemo(() => ({
    currency: currency(),
    amount: suggestedInstallment() ?? undefined,
  }));

  const openAdd = () => {
    action.clear();
    setEntryMode('monthly');
    setCurrency('IDR');
    setPrincipal(null);
    chooseLender('spaylater');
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
    const icon = String(data.get('icon') ?? 'wallet');
    const color = String(data.get('color') ?? '#475569');
    const disbursedTo = String(data.get('disbursedTo') ?? '');
    const installment = readMinorUnits(data, 'installment', currency());
    const months = Number(data.get('tenor'));
    const isMonthly = entryMode() === 'monthly';
    const lender =
      lenderId() === 'custom'
        ? {
            name: String(data.get('lenderName') ?? '').trim(),
            icon: isAccountIcon(icon) ? icon : 'wallet',
            color: isAccountColor(color) ? color : '#475569',
          }
        : { preset: lenderId() };
    return action.run(
      () =>
        createDebt({
          data: {
            lender,
            currency: currency(),
            principal: isMonthly
              ? installment * Math.max(months || 0, 1)
              : readMinorUnits(data, 'principal', currency()),
            monthlyRateBasisPoints: isMonthly ? 0 : percentToBasisPoints(data.get('ratePercent')),
            adminFee: isMonthly
              ? { kind: 'fixed', amount: 0 }
              : feeKind() === 'percent'
                ? {
                    kind: 'percent',
                    basisPoints: percentToBasisPoints(data.get('adminFeePercent')),
                  }
                : { kind: 'fixed', amount: readMinorUnits(data, 'adminFeeAmount', currency()) },
            monthlyFee: isMonthly ? 0 : readMinorUnits(data, 'monthlyFee', currency()),
            tenor: months,
            dueDay: Number(data.get('dueDay')),
            start: String(data.get('start')),
            installment: installment > 0 ? installment : null,
            disbursedTo: disbursedTo === '' || disbursedTo === 'none' ? null : disbursedTo,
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
    chooseLender,
    entryMode,
    setEntryMode,
    terms,
    currency,
    setCurrency: (next: Currency) => {
      setPrincipal(null);
      setCurrency(next);
    },
    setPrincipal,
    setRatePercent,
    tenor,
    setTenor,
    setMonthlyFee,
    feeKind,
    setFeeKind,
    formTerms,
    installmentDefault,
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
