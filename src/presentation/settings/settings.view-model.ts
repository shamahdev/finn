import { useRouter } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';

import type { Currency } from '../../domain/money/amounts';
import { createFormAction } from '../components/create-form-action';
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
      async (result) => {
        if (result.ok) {
          setNotice(`New Accounts now default to ${currency}.`);
          await router.invalidate();
        }
      },
    );
  };

  const changeStartDay = (periodStartDay: number) => {
    setNotice('');
    return action.run(
      () => updatePeriodStartDay({ data: { periodStartDay } }),
      async (result) => {
        if (result.ok) {
          setNotice(`Periods now start on day ${periodStartDay}.`);
          await router.invalidate();
        }
      },
    );
  };

  const changeBudgetWarningThreshold = (budgetWarningThreshold: number) => {
    setNotice('');
    return action.run(
      () => updateBudgetWarningThreshold({ data: { budgetWarningThreshold } }),
      async (result) => {
        if (result.ok) {
          setNotice(`Budgets now warn at ${budgetWarningThreshold}% spent.`);
          await router.invalidate();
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
