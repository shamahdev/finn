import { Show, createContext, createMemo, createSignal, onCleanup, useContext } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { AccountDialogs } from '../accounts/account-dialogs';
import { createAccountsViewModel } from '../accounts/accounts.view-model';
import { SalarySheet } from '../bills/salary-sheet';
import { SubscriptionSheet } from '../bills/subscription-sheet';
import { ActionSheet, ActionSheetHeader } from '../components/action-sheet';
import { FormMessage } from '../components/form-message';
import { onAppDataInvalidated } from '../components/invalidate-data';
import { createSalariesViewModel } from '../salaries/salaries.view-model';
import { createSubscriptionsViewModel } from '../subscriptions/subscriptions.view-model';
import { TransactionSheet } from '../transactions/transaction-sheet';
import { createTransactionFormViewModel } from '../transactions/transactions.view-model';
import type { RecordKind } from '../transactions/transactions.view-model';
import { getActionSheetContext } from './actions.functions';
import type { ActionSheetContextData } from './actions.functions';

type PendingAction =
  | { type: 'transaction'; kind: RecordKind; accountId?: string }
  | { type: 'account' }
  | { type: 'subscription' }
  | { type: 'salary' };

export type ActionSheetsApi = {
  openTransaction: (options?: { kind?: RecordKind; accountId?: string }) => void;
  openAddAccount: () => void;
  openAddSubscription: () => void;
  openAddSalary: () => void;
  markContextStale: () => void;
};

const ActionSheetsContext = createContext<ActionSheetsApi>();

const emptyContext: ActionSheetContextData = {
  accounts: [],
  categories: [],
  recentCategories: [],
  templates: [],
  defaultCurrency: 'IDR',
  rate: null,
  today: new Date().toISOString().slice(0, 10),
};

const pendingTitle = (action: PendingAction) => {
  switch (action.type) {
    case 'transaction':
      return 'Record transaction';
    case 'account':
      return 'Add account';
    case 'subscription':
      return 'Add subscription';
    case 'salary':
      return 'Add salary';
  }
};

export function ActionSheetsProvider(props: ParentProps) {
  const [contextData, setContextData] = createSignal<ActionSheetContextData | null>(null);
  const [pendingAction, setPendingAction] = createSignal<PendingAction | null>(null);
  const [loadError, setLoadError] = createSignal('');
  let stale = false;
  let inFlight: Promise<ActionSheetContextData> | null = null;

  onCleanup(
    onAppDataInvalidated(() => {
      stale = true;
    }),
  );

  const data = createMemo(() => contextData() ?? emptyContext);

  const fetchContext = async () => {
    if (!inFlight) {
      inFlight = getActionSheetContext()
        .then((next) => {
          setContextData(next);
          stale = false;
          setLoadError('');
          return next;
        })
        .finally(() => {
          inFlight = null;
        });
    }
    return inFlight;
  };

  const refreshInBackground = () => {
    stale = true;
    void fetchContext().catch(() => {});
  };

  const transactionVm = createTransactionFormViewModel(
    () => ({
      accounts: data().accounts,
      categories: data().categories,
      recentCategories: data().recentCategories,
      templates: data().templates,
      rate: data().rate,
      defaultCurrency: data().defaultCurrency,
    }),
    { onSaved: refreshInBackground },
  );

  const accountsData = createMemo(() => ({
    accounts: data().accounts,
    defaultCurrency: data().defaultCurrency,
  }));
  const accountVm = createAccountsViewModel(accountsData, { onSaved: refreshInBackground });

  const subscriptionsData = createMemo(() => ({
    accounts: data().accounts,
    categories: data().categories,
  }));
  const subscriptionVm = createSubscriptionsViewModel(subscriptionsData, {
    onSaved: refreshInBackground,
  });

  const salariesData = createMemo(() => ({
    accounts: data().accounts,
  }));
  const salaryVm = createSalariesViewModel(salariesData, { onSaved: refreshInBackground });

  const closeAll = () => {
    transactionVm.closeEdit();
    accountVm.closeEdit();
    subscriptionVm.closeEdit();
    salaryVm.closeEdit();
  };

  const openResolved = (action: PendingAction) => {
    closeAll();
    switch (action.type) {
      case 'transaction':
        transactionVm.openNew(action.kind, action.accountId);
        break;
      case 'account':
        accountVm.openAdd();
        break;
      case 'subscription':
        subscriptionVm.openNew();
        break;
      case 'salary':
        salaryVm.openNew();
        break;
    }
  };

  const openAction = (action: PendingAction) => {
    setLoadError('');
    if (contextData()) {
      openResolved(action);
      if (stale) {
        void fetchContext().catch(() => {});
      }
      return;
    }
    closeAll();
    setPendingAction(action);
    void fetchContext()
      .then(() => {
        if (pendingAction() === action) {
          setPendingAction(null);
          openResolved(action);
        }
      })
      .catch(() => {
        if (pendingAction() === action) {
          setLoadError('Could not load form data. Try again.');
        }
      });
  };

  const api: ActionSheetsApi = {
    openTransaction: (options) =>
      openAction({
        type: 'transaction',
        kind: options?.kind ?? 'expense',
        accountId: options?.accountId,
      }),
    openAddAccount: () => openAction({ type: 'account' }),
    openAddSubscription: () => openAction({ type: 'subscription' }),
    openAddSalary: () => openAction({ type: 'salary' }),
    markContextStale: () => {
      stale = true;
    },
  };

  return (
    <ActionSheetsContext value={api}>
      {props.children}

      <ActionSheet
        open={pendingAction() !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null);
            setLoadError('');
          }
        }}
      >
        <Show when={pendingAction()}>
          {(action) => (
            <div class="flex flex-col gap-4 pb-2">
              <ActionSheetHeader>{pendingTitle(action())}</ActionSheetHeader>
              <Show
                when={loadError()}
                fallback={
                  <div class="flex flex-col gap-3 py-4">
                    <div class="h-10 animate-pulse rounded-xl bg-(--ui-muted) motion-reduce:animate-none" />
                    <div class="h-10 animate-pulse rounded-xl bg-(--ui-muted) motion-reduce:animate-none" />
                    <div class="h-10 animate-pulse rounded-xl bg-(--ui-muted) motion-reduce:animate-none" />
                  </div>
                }
              >
                <FormMessage error={loadError()} />
              </Show>
            </div>
          )}
        </Show>
      </ActionSheet>

      <TransactionSheet
        vm={transactionVm}
        categories={data().categories}
        rate={data().rate}
        today={data().today}
        onAddAccount={() => api.openAddAccount()}
      />
      <AccountDialogs vm={accountVm} />
      <SubscriptionSheet vm={subscriptionVm} categories={data().categories} today={data().today} />
      <SalarySheet vm={salaryVm} today={data().today} />
    </ActionSheetsContext>
  );
}

export function useActionSheets(): ActionSheetsApi {
  const ctx = useContext(ActionSheetsContext);
  if (!ctx) {
    throw new Error('useActionSheets must be used within ActionSheetsProvider');
  }
  return ctx;
}
