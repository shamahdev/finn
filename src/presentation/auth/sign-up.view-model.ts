import { useNavigate } from '@tanstack/solid-router';

import { signUp } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createSignUpViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const email = String(data.get('email')).trim();
    return action.run(
      () =>
        signUp({
          data: {
            name: String(data.get('name')).trim(),
            email,
            password: String(data.get('password')),
          },
        }),
      async (result) => {
        if (result.ok) {
          await navigate({ to: '/verify', search: { email } });
        }
      },
    );
  };

  return { pending: action.pending, error: action.error, submit };
}
