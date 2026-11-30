import { useRouter } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

import {
  isAccountColor,
  isAccountIcon,
  isAccountPresetId,
} from '../../domain/account/account-presets';
import type { Currency } from '../../domain/money/amounts';
import { todayIn } from '../../domain/period/period';
import { createFormAction } from '../components/create-form-action';
import { readMinorUnits } from '../components/money-input';
import {
  createAccount,
  deleteAccount,
  unarchiveAccount,
  updateAccount,
} from './accounts.functions';
import type { getAccountsPage } from './accounts.functions';
import { adjustAccountBalance } from '../transactions/transactions.functions';

type AccountsPage = Awaited<ReturnType<typeof getAccountsPage>>;
export type AccountView = AccountsPage['accounts'][number];
export type LookMode = 'preset' | 'custom';

const readLook = (data: FormData, mode: LookMode) => {
  const preset = String(data.get('preset'));
  const icon = String(data.get('icon'));
  const color = String(data.get('color'));
  if (mode === 'preset' && isAccountPresetId(preset)) {
    return { preset };
  }
  if (mode === 'custom' && isAccountIcon(icon) && isAccountColor(color)) {
    return { name: String(data.get('name')).trim(), icon, color };
  }
  throw new Error(`The form has no valid ${mode} Account look.`);
};

const today = () => todayIn('Asia/Jakarta');

export function createAccountsViewModel(page: Accessor<AccountsPage>) {
  const router = useRouter();
  const action = createFormAction();
  const [editing, setEditing] = createSignal<AccountView | 'new' | null>(null);
  const [removing, setRemoving] = createSignal<AccountView | null>(null);
  const [adjusting, setAdjusting] = createSignal<AccountView | null>(null);
  const [lookMode, setLookMode] = createSignal<LookMode>('preset');
  const [currency, setCurrency] = createSignal<Currency>('IDR');

  const refresh = async (result: { ok: boolean }) => {
    if (result.ok) {
      setEditing(null);
      setRemoving(null);
      setAdjusting(null);
      await router.invalidate();
    }
  };

  const active = () => page().accounts.filter((a) => !a.archived);
  const archived = () => page().accounts.filter((a) => a.archived);
  const editedAccount = () => {
    const edited = editing();
    return edited === 'new' ? null : edited;
  };

  const openAdd = () => {
    setLookMode('preset');
    setCurrency(page().defaultCurrency);
    setEditing('new');
  };

  const openEdit = (account: AccountView) => {
    setLookMode(account.preset ? 'preset' : 'custom');
    setCurrency(account.currency);
    setEditing(account);
  };

  const closeEdit = () => setEditing(null);

  const save = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const look = readLook(data, lookMode());
    const startingBalance = readMinorUnits(data, 'startingBalance', currency());
    const edited = editedAccount();
    return action.run(
      () =>
        edited
          ? updateAccount({ data: { id: edited.id, look, startingBalance } })
          : createAccount({
              data: {
                look,
                currency: currency(),
                startingBalance,
              },
            }),
      refresh,
    );
  };

  const openRemove = (account: AccountView) => setRemoving(account);
  const closeRemove = () => setRemoving(null);

  const remove = (deleteTransactions: boolean) => {
    const account = removing();
    if (!account) {
      return;
    }
    return action.run(
      () => deleteAccount({ data: { id: account.id, deleteTransactions } }),
      refresh,
    );
  };

  const openAdjust = (account: AccountView) => setAdjusting(account);
  const closeAdjust = () => setAdjusting(null);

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
      refresh,
    );
  };

  const restore = (account: AccountView) =>
    action.run(() => unarchiveAccount({ data: { id: account.id } }), refresh);

  return {
    pending: action.pending,
    error: action.error,
    active,
    archived,
    editing,
    editedAccount,
    lookMode,
    setLookMode,
    currency,
    setCurrency,
    openAdd,
    openEdit,
    closeEdit,
    save,
    removing,
    openRemove,
    closeRemove,
    remove,
    restore,
    adjusting,
    openAdjust,
    closeAdjust,
    adjust,
    today,
  };
}
