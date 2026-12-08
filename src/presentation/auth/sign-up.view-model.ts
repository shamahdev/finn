import { useNavigate } from '@tanstack/solid-router';

import { startSignUpOtp } from './auth.functions';
import { createFormAction } from '../components/create-form-action';

export function createSignUpViewModel() {
  const navigate = useNavigate();
  const action = createFormAction();

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const email = String(data.get('email')).trim();
    return action.run(
      () => startSignUpOtp({ data: { email } }),
      async (result) => {
        if (result.ok) {
          await navigate({ to: '/verify', search: { email, mode: 'sign-in' } });
        }
      },
    );
  };

  return { pending: action.pending, error: action.error, submit };
}
