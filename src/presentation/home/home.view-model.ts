import { useNavigate } from '@tanstack/solid-router';

import { signOut } from '../auth/auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createHomeViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();

  const signOutAndLeave = () =>
    action.run(signOut, async (result) => {
      if (result.ok) {
        await navigate({ to: '/sign-in' });
      }
    });

  return { pending: action.pending, error: action.error, signOut: signOutAndLeave };
}
