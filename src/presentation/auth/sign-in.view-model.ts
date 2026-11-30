import { useNavigate } from '@tanstack/solid-router';

import { signIn } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createSignInViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const email = String(data.get('email')).trim();
    return action.run(
      () => signIn({ data: { email, password: String(data.get('password')) } }),
      (result) => {
        if (result.ok) {
          return navigate({ to: '/' });
        }
        if (result.unverified) {
          return navigate({ to: '/verify', search: { email } });
        }
      },
    );
  };

  return { pending: action.pending, error: action.error, submit };
}
