import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';

import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { resetData } from './settings.functions';

export const resetConfirmation = 'RESET';

export function createResetDataViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [confirming, setConfirming] = createSignal(false);
  const [typed, setTyped] = createSignal('');
  const confirmed = () => typed().trim().toUpperCase() === resetConfirmation;

  const confirm = () => {
    if (!confirmed()) {
      return;
    }
    return action.run(
      () => resetData(),
      (result) => {
        if (result.ok) {
          setConfirming(false);
          toast.success('Your data was reset');
          void invalidateAppData(router);
        }
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    confirming,
    typed,
    setTyped,
    confirmed,
    openConfirm: () => {
      action.clear();
      setTyped('');
      setConfirming(true);
    },
    closeConfirm: () => {
      action.clear();
      setConfirming(false);
    },
    confirm,
  };
}
