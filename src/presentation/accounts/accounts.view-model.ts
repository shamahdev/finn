import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import {
  accountColors,
  isAccountColor,
  isAccountIcon,
  isAccountPresetId,
  isLastActiveCashAccount,
} from '../../domain/account/account-presets';
import type {
  AccountColor,
  AccountIcon,
  AccountPresetId,
} from '../../domain/account/account-presets';
import type { Currency } from '../../domain/money/amounts';
import { todayIn } from '../../domain/period/period';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { readMinorUnits } from '../components/money-input';
import {
  createAccount,
  deleteAccount,
  saveAccountOrder,
  unarchiveAccount,
  updateAccount,
} from './accounts.functions';
import type { getAccountsPage } from './accounts.functions';
import { adjustAccountBalance } from '../transactions/transactions.functions';

type AccountsPage = Awaited<ReturnType<typeof getAccountsPage>>;
export type AccountView = AccountsPage['accounts'][number];
export type LookMode = 'preset' | 'custom';

const readLook = (
  data: FormData,
  mode: LookMode,
  selectedPreset: AccountPresetId | null,
  customIcon: AccountIcon,
  customColor: AccountColor,
) => {
  if (mode === 'preset') {
    const rawPreset = String(data.get('preset') ?? '');
    const preset = isAccountPresetId(rawPreset) ? rawPreset : selectedPreset;
    if (preset) {
      return { preset };
    }
    return null;
  }
  const rawIcon = String(data.get('icon') ?? '');
  const rawColor = String(data.get('color') ?? '');
  const icon = isAccountIcon(rawIcon) ? rawIcon : customIcon;
  const color = isAccountColor(rawColor) ? rawColor : customColor;
  const name = String(data.get('name') ?? '').trim();
  if (!name) {
    return null;
  }
  return { name, icon, color };
};

const today = () => todayIn('Asia/Jakarta');

export function createAccountsViewModel(
  page: Accessor<AccountsPage>,
  options?: { onSaved?: () => void },
) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<AccountView | 'new' | null>(null);
  const [removing, setRemoving] = createSignal<AccountView | null>(null);
  const [adjusting, setAdjusting] = createSignal<AccountView | null>(null);
  const [lookMode, setLookMode] = createSignal<LookMode>('preset');
  const [selectedPreset, setSelectedPreset] = createSignal<AccountPresetId | null>(null);
  const [customName, setCustomName] = createSignal('');
  const [customIcon, setCustomIcon] = createSignal<AccountIcon>('wallet');
  const [customColor, setCustomColor] = createSignal<AccountColor>(accountColors[0]);
  const [currency, setCurrency] = createSignal<Currency>('IDR');
  const [isDefaultExpense, setIsDefaultExpense] = createSignal(false);
  const [isDefaultIncome, setIsDefaultIncome] = createSignal(false);
  const [accountNumber, setAccountNumber] = createSignal('');
  const [label, setLabel] = createSignal('');

  const refresh = (message: string) => (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      setRemoving(null);
      setAdjusting(null);
      toast.success(message);
      options?.onSaved?.();
      void invalidateAppData(router);
    }
  };

  const active = () => page().accounts.filter((a) => !a.archived);
  const archived = () => page().accounts.filter((a) => a.archived);
  const isProtectedCash = (account: AccountView) =>
    isLastActiveCashAccount(account, page().accounts);
  const editedAccount = () => {
    const edited = editing();
    return edited === 'new' ? null : edited;
  };

  const openAdd = () => {
    action.clear();
    setLookMode('preset');
    setSelectedPreset(null);
    setCustomName('');
    setCustomIcon('wallet');
    setCustomColor(accountColors[0]);
    setCurrency(page().defaultCurrency);
    setIsDefaultExpense(false);
    setIsDefaultIncome(false);
    setAccountNumber('');
    setLabel('');
    setEditing('new');
  };

  const openEdit = (account: AccountView) => {
    action.clear();
    const preset = account.preset && isAccountPresetId(account.preset) ? account.preset : null;
    setLookMode(preset ? 'preset' : 'custom');
    setSelectedPreset(preset);
    setCustomName(preset ? '' : account.name);
    setCustomIcon(account.icon);
    setCustomColor(accountColors.find((c) => c === account.color) ?? accountColors[0]);
    setCurrency(account.currency);
    setIsDefaultExpense(account.isDefaultExpense);
    setIsDefaultIncome(account.isDefaultIncome);
    setAccountNumber(account.accountNumber ?? '');
    setLabel(account.label ?? '');
    setEditing(account);
  };

  const closeEdit = () => {
    action.clear();
    setEditing(null);
  };

  const switchToCustomWithName = (name: string) => {
    setCustomName(name);
    setLookMode('custom');
  };

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const edited = editedAccount();
    const look =
      edited && isProtectedCash(edited)
        ? ({ preset: 'cash' } as const)
        : readLook(data, lookMode(), selectedPreset(), customIcon(), customColor());
    if (!look) {
      return action.run(
        () =>
          Promise.resolve({
            ok: false as const,
            message:
              lookMode() === 'preset'
                ? 'Choose a bank, e-wallet, or cash.'
                : 'Enter an account name.',
          }),
        () => {},
      );
    }
    const startingBalance = readMinorUnits(data, 'startingBalance', currency());
    const rawAccountNumber = accountNumber().trim();
    const rawLabel = label().trim();
    return action.run(
      () =>
        edited
          ? updateAccount({
              data: {
                id: edited.id,
                look,
                startingBalance,
                isDefaultExpense: isDefaultExpense(),
                isDefaultIncome: isDefaultIncome(),
                accountNumber: rawAccountNumber || null,
                label: rawLabel || null,
              },
            })
          : createAccount({
              data: {
                look,
                currency: currency(),
                startingBalance,
                isDefaultExpense: isDefaultExpense(),
                isDefaultIncome: isDefaultIncome(),
                accountNumber: rawAccountNumber || null,
                label: rawLabel || null,
              },
            }),
      refresh(edited ? 'Account updated' : 'Account added'),
    );
  };

  const toggleDefault = (account: AccountView, kind: 'expense' | 'income') => {
    const preset = account.preset && isAccountPresetId(account.preset) ? account.preset : null;
    const look = preset
      ? ({ preset } as const)
      : {
          name: account.name,
          icon: account.icon,
          color: accountColors.find((c) => c === account.color) ?? accountColors[0],
        };
    const nextExpense = kind === 'expense' ? !account.isDefaultExpense : account.isDefaultExpense;
    const nextIncome = kind === 'income' ? !account.isDefaultIncome : account.isDefaultIncome;
    const label =
      kind === 'expense'
        ? nextExpense
          ? `${account.name} set as default expense account`
          : 'Default expense account cleared'
        : nextIncome
          ? `${account.name} set as default income account`
          : 'Default income account cleared';
    return action.run(
      () =>
        updateAccount({
          data: {
            id: account.id,
            look,
            startingBalance: account.startingBalance,
            isDefaultExpense: nextExpense,
            isDefaultIncome: nextIncome,
            accountNumber: account.accountNumber,
            label: account.label,
          },
        }),
      refresh(label),
    );
  };

  const openRemove = (account: AccountView) => {
    action.clear();
    setRemoving(account);
  };
  const closeRemove = () => {
    action.clear();
    setRemoving(null);
  };

  const remove = (deleteTransactions: boolean) => {
    const account = removing();
    if (!account) {
      return;
    }
    return action.run(
      () => deleteAccount({ data: { id: account.id, deleteTransactions } }),
      refresh(deleteTransactions ? 'Account deleted' : 'Account archived'),
    );
  };

  const openAdjust = (account: AccountView) => {
    action.clear();
    setAdjusting(account);
  };
  const closeAdjust = () => {
    action.clear();
    setAdjusting(null);
  };

  const adjust = (form: HTMLFormElement) => {
    const account = adjusting();
    if (!account) {
      return;
    }
    const data = new FormData(form);
    return action.run(
      () =>
        adjustAccountBalance({
          data: {
            accountId: account.id,
            balance: readMinorUnits(data, 'balance', account.currency),
            date: String(data.get('date')),
            note: String(data.get('note') ?? '').trim(),
          },
        }),
      refresh('Balance adjusted'),
    );
  };

  const restore = (account: AccountView) =>
    action.run(() => unarchiveAccount({ data: { id: account.id } }), refresh('Account restored'));

  const reorder = (orderedIds: ReadonlyArray<AccountView['id']>) =>
    saveAccountOrder({ data: { orderedIds: [...orderedIds] } });

  return {
    pending: action.pending,
    error: action.error,
    active,
    archived,
    isProtectedCash,
    editing,
    editedAccount,
    lookMode,
    setLookMode,
    selectedPreset,
    setSelectedPreset,
    customName,
    setCustomName,
    customIcon,
    setCustomIcon,
    customColor,
    setCustomColor,
    switchToCustomWithName,
    currency,
    setCurrency,
    isDefaultExpense,
    setIsDefaultExpense,
    isDefaultIncome,
    setIsDefaultIncome,
    accountNumber,
    setAccountNumber,
    label,
    setLabel,
    toggleDefault,
    openAdd,
    openEdit,
    closeEdit,
    save,
    removing,
    openRemove,
    closeRemove,
    remove,
    restore,
    reorder,
    adjusting,
    openAdjust,
    closeAdjust,
    adjust,
    today,
  };
}
