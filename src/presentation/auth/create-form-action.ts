import { createSignal } from 'solid-js';

import type { AuthResult } from './auth.functions';

// Runs one server call at a time and keeps its error message for the View.
export function createFormAction() {
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal('');

  const run = async (
    call: () => Promise<AuthResult>,
    onDone: (result: AuthResult) => void | Promise<void>,
  ) => {
    if (pending()) {
      return;
    }
    setPending(true);
    setError('');
    try {
      const result = await call();
      if (!result.ok) {
        setError(result.message);
      }
      await onDone(result);
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  };

  return { pending, error, run };
}
