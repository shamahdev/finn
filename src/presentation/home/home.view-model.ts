import { useNavigate } from '@tanstack/solid-router';

import { signOut } from '../auth/auth.functions';
import { createFormAction } from '../components/create-form-action';
import { clearSessionUserCache } from '../components/invalidate-data';

export function createHomeViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();

  const signOutAndLeave = () =>
    action.run(signOut, async (result) => {
      if (result.ok) {
        clearSessionUserCache();
        await navigate({ to: '/sign-in' });
      }
    });

  return { pending: action.pending, error: action.error, signOut: signOutAndLeave };
}
