import { createSignal } from 'solid-js';

type Outcome = { ok: true } | { ok: false; message: string };

// Runs one server call at a time and keeps its error message for the View.
export function createFormAction() {
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal('');

  const run = async <R extends Outcome>(
    call: () => Promise<R>,
    onDone: (result: R) => void | Promise<void>,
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

  return { pending, error, clear: () => setError(''), run };
}
