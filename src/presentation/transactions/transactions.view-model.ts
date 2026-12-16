import { useNavigate, useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createMemo, createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import { defaultAccountForKind } from '../../domain/account/account';
import { convertAmount } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel, periodOf, shiftPeriod } from '../../domain/period/period';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import { createTransaction, removeTransaction, updateTransaction } from './transactions.functions';
import type { getTransactionsPage } from './transactions.functions';

type Page = Awaited<ReturnType<typeof getTransactionsPage>>;
export type TransactionView = Page['view']['transactions'][number];
export type RecordKind = 'expense' | 'income' | 'transfer';
type AccountView = Page['accounts'][number];
type CategoryView = Page['categories'][number];

export type TransactionFormContext = Pick<Page, 'accounts' | 'categories' | 'rate'> & {
  defaultCurrency?: Currency;
  feeOf?: (transfer: TransactionView) => number;
};

const firstUsable = (accounts: ReadonlyArray<AccountView>, except?: string) =>
  accounts.find((a) => !a.archived && a.id !== except)?.id ?? null;

export function createTransactionFormViewModel(
  data: Accessor<TransactionFormContext>,
  options?: { onSaved?: () => void },
) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<TransactionView | 'new' | null>(null);
  const [kind, setKind] = createSignal<RecordKind>('expense');
  const [accountId, setAccountId] = createSignal<string | null>(null);
  const [toAccountId, setToAccountId] = createSignal<string | null>(null);
  const [amount, setAmount] = createSignal<number | null>(null);
  let accountTouched = false;

  const accountsById = createMemo(
    () => new Map<string, AccountView>(data().accounts.map((a) => [a.id, a])),
  );
  const accountNamed = (id: string) => accountsById().get(id);

  const editedTransaction = () => {
    const edited = editing();
    return edited === 'new' ? null : edited;
  };

  // Pickers hide archived Accounts and hidden Categories, but keep the ones the
  // edited Transaction already uses.
  const accountChoices = () => {
    const edited = editedTransaction();
    const keep = new Set(
      edited ? [edited.accountId, edited.kind === 'transfer' ? edited.toAccountId : ''] : [],
    );
    return data().accounts.filter((a) => !a.archived || keep.has(a.id));
  };

  const activeAccountCount = () => data().accounts.filter((a) => !a.archived).length;

  const categoryChoices = () => {
    const edited = editedTransaction();
    const keep = edited && 'categoryId' in edited ? edited.categoryId : '';
    return data().categories.filter((c) => c.kind === kind() && (!c.hidden || c.id === keep));
  };

  const currencyOf = (id: string | null): Currency =>
    (id ? accountNamed(id)?.currency : undefined) ?? data().defaultCurrency ?? 'IDR';
  const crossCurrency = () =>
    kind() === 'transfer' &&
    accountId() !== null &&
    toAccountId() !== null &&
    currencyOf(accountId()) !== currencyOf(toAccountId());

  // The received amount the form starts with: the edited value, or the sent
  // amount at the latest Exchange rate.
  const suggestedToAmount = () => {
    const edited = editedTransaction();
    if (edited?.kind === 'transfer' && edited.toAccountId === toAccountId()) {
      return edited.toAmount;
    }
    const rate = data().rate;
    const sent = amount();
    return rate && sent !== null
      ? convertAmount(sent, currencyOf(accountId()), currencyOf(toAccountId()), rate)
      : undefined;
  };

  const receivedDefault = createMemo(() => ({
    currency: currencyOf(toAccountId()),
    amount: suggestedToAmount(),
  }));

  const feeOf = (transfer: TransactionView) => data().feeOf?.(transfer) ?? 0;

  const openNew = (initialKind: RecordKind = 'expense', preferredAccountId?: string) => {
    action.clear();
    const hasPreferred =
      Boolean(preferredAccountId) &&
      data().accounts.some((a) => a.id === preferredAccountId && !a.archived);
    accountTouched = hasPreferred;
    const preferred = hasPreferred
      ? (preferredAccountId ?? null)
      : defaultAccountForKind(data().accounts, initialKind);
    setKind(initialKind);
    setAccountId(preferred);
    setToAccountId(firstUsable(data().accounts, preferred ?? undefined));
    setAmount(null);
    setEditing('new');
  };

  const selectKind = (next: RecordKind) => {
    setKind(next);
    if (!editedTransaction() && !accountTouched) {
      const nextAccount = defaultAccountForKind(data().accounts, next);
      setAccountId(nextAccount);
      setToAccountId(firstUsable(data().accounts, nextAccount ?? undefined));
    }
  };

  const selectAccountId = (next: string | null) => {
    accountTouched = true;
    setAccountId(next);
  };

  const openEdit = (transaction: TransactionView) => {
    action.clear();
    if (transaction.kind === 'adjustment') {
      setKind('expense');
    } else {
      setKind(transaction.kind);
    }
    setAccountId(transaction.accountId);
    setToAccountId(transaction.kind === 'transfer' ? transaction.toAccountId : null);
    setAmount(transaction.amount);
    setEditing(transaction);
  };

  const closeEdit = () => {
    action.clear();
    setEditing(null);
  };

  const refresh = (successMessage: string) => (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      toast.success(successMessage);
      options?.onSaved?.();
      void invalidateAppData(router);
    }
  };

  const save = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    const edited = editedTransaction();
    const from = accountId() ?? '';
    const common = {
      date: String(formData.get('date')),
      note: String(formData.get('note') ?? '').trim(),
    };
    const amountIn = (currency: Currency) => readMinorUnits(formData, 'amount', currency);

    if (edited?.kind === 'adjustment') {
      return action.run(
        () =>
          updateTransaction({
            data: {
              id: edited.id,
              input: {
                ...common,
                kind: 'adjustment',
                amount: amountIn(currencyOf(edited.accountId)),
              },
            },
          }),
        refresh('Adjustment updated'),
      );
    }

    const currentKind = kind();
    const input =
      currentKind === 'transfer'
        ? {
            ...common,
            kind: currentKind,
            accountId: from,
            toAccountId: toAccountId() ?? '',
            amount: amountIn(currencyOf(from)),
            toAmount: crossCurrency()
              ? readMinorUnits(formData, 'toAmount', currencyOf(toAccountId()))
              : undefined,
            fee: readMinorUnits(formData, 'fee', currencyOf(from)),
          }
        : {
            ...common,
            kind: currentKind,
            accountId: from,
            categoryId: String(formData.get('categoryId')),
            amount: amountIn(currencyOf(from)),
          };
    return action.run(
      () =>
        edited
          ? updateTransaction({ data: { id: edited.id, input } })
          : createTransaction({ data: input }),
      refresh(edited ? 'Transaction updated' : 'Transaction recorded'),
    );
  };

  return {
    pending: () => action.pending(),
    error: () => action.error(),
    accountNamed,
    accountChoices,
    activeAccountCount,
    categoryChoices,
    currencyOf,
    crossCurrency,
    receivedDefault,
    feeOf,
    editing,
    editedTransaction,
    kind,
    setKind: selectKind,
    accountId,
    setAccountId: selectAccountId,
    toAccountId,
    setToAccountId,
    amount,
    setAmount,
    openNew,
    openEdit,
    closeEdit,
    save,
  };
}

export type TransactionFormViewModel = ReturnType<typeof createTransactionFormViewModel>;

export function createTransactionsViewModel(page: Accessor<Page>) {
  const router = useRouter();
  const navigate = useNavigate();
  const deleteAction = createFormAction();
  const [deleting, setDeleting] = createSignal<TransactionView | null>(null);

  const feeOf = (transfer: TransactionView) =>
    page().view.transactions.find((t) => t.kind === 'expense' && t.transferId === transfer.id)
      ?.amount ?? 0;

  const form = createTransactionFormViewModel(() => ({
    accounts: page().accounts,
    categories: page().categories,
    rate: page().rate,
    defaultCurrency: page().view.defaultCurrency,
    feeOf,
  }));

  const categoriesById = createMemo(
    () => new Map<string, CategoryView>(page().categories.map((c) => [c.id, c])),
  );
  const categoryNamed = (id: string) => categoriesById().get(id);

  const period = () => page().view.period;
  const currentPeriodKey = () => periodOf(page().today, page().view.periodStartDay).key;
  const isCurrentPeriod = () => period().key === currentPeriodKey();
  const label = () => periodLabel(period());
  const goToPeriod = (by: number, account?: string) =>
    navigate({
      to: '/transactions',
      search: {
        period: shiftPeriod(period(), by, page().view.periodStartDay).key,
        account,
      },
    });
  const goToCurrentPeriod = (account?: string) =>
    navigate({
      to: '/transactions',
      search: { period: undefined, account },
    });

  const totals = (kindOf: 'expense' | 'income') =>
    page()
      .view.totals.filter((t) => t.kind === kindOf)
      .map((t) => ({ ...t, name: categoryNamed(t.categoryId)?.name ?? 'Deleted Category' }));

  const openDelete = (transaction: TransactionView) => setDeleting(transaction);
  const closeDelete = () => setDeleting(null);
  const confirmDelete = () => {
    const transaction = deleting();
    if (!transaction) {
      return;
    }
    return deleteAction.run(
      () => removeTransaction({ data: { id: transaction.id } }),
      (result) => {
        if (result.ok) {
          setDeleting(null);
          toast.success('Transaction deleted');
          void invalidateAppData(router);
        }
      },
    );
  };

  return {
    ...form,
    pending: () => form.pending() || deleteAction.pending(),
    error: () => form.error() || deleteAction.error(),
    period,
    isCurrentPeriod,
    label,
    goToPeriod,
    goToCurrentPeriod,
    totals,
    categoryNamed,
    deleting,
    openDelete,
    closeDelete,
    confirmDelete,
  };
}
