import { useRouter } from '@tanstack/solid-router';
import { createSignal } from 'solid-js';

import { createFormAction } from '../components/create-form-action';
import { createPersonalKey, revokePersonalKey } from './personal-keys.functions';
import type { Permission } from './personal-keys.functions';

export function createPersonalKeysViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [created, setCreated] = createSignal<string | null>(null);
  const [revoking, setRevoking] = createSignal<{ id: string; name: string } | null>(null);

  const create = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const expiry = String(data.get('expiry'));
    const permission: Permission = data.get('permission') === 'read' ? 'read' : 'read-write';
    return action.run(
      () =>
        createPersonalKey({
          data: {
            name: String(data.get('name')).trim(),
            permission,
            expiresInDays: expiry === 'never' ? null : Number(expiry),
          },
        }),
      async (result) => {
        form.reset();
        setCreated(result.key);
        await router.invalidate();
      },
    );
  };

  const confirmRevoke = () => {
    const key = revoking();
    if (!key) {
      return;
    }
    return action.run(
      () => revokePersonalKey({ data: { id: key.id } }),
      async () => {
        setRevoking(null);
        await router.invalidate();
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    create,
    created,
    dismissCreated: () => setCreated(null),
    revoking,
    openRevoke: (key: { id: string; name: string }) => setRevoking(key),
    closeRevoke: () => setRevoking(null),
    confirmRevoke,
  };
}
