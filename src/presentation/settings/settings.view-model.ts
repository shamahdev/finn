import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';

import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import {
  updateBudgetWarningThreshold,
  updateDefaultCurrency,
  updatePeriodStartDay,
} from './settings.functions';

export function createSettingsViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [notice, setNotice] = createSignal('');

  const changeCurrency = (currency: Currency) => {
    setNotice('');
    return action.run(
      () => updateDefaultCurrency({ data: { currency } }),
      (result) => {
        if (result.ok) {
          const message = `New Accounts now default to ${currency}.`;
          setNotice(message);
          toast.success(message);
          void invalidateAppData(router);
        }
      },
    );
  };

  const changeStartDay = (periodStartDay: number) => {
    setNotice('');
    return action.run(
      () => updatePeriodStartDay({ data: { periodStartDay } }),
      (result) => {
        if (result.ok) {
          const message = `Periods now start on day ${periodStartDay}.`;
          setNotice(message);
          toast.success(message);
          void invalidateAppData(router);
        }
      },
    );
  };

  const changeBudgetWarningThreshold = (budgetWarningThreshold: number) => {
    setNotice('');
    return action.run(
      () => updateBudgetWarningThreshold({ data: { budgetWarningThreshold } }),
      (result) => {
        if (result.ok) {
          const message = `Budgets now warn at ${budgetWarningThreshold}% spent.`;
          setNotice(message);
          toast.success(message);
          void invalidateAppData(router);
        }
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    notice,
    changeCurrency,
    changeStartDay,
    changeBudgetWarningThreshold,
  };
}
