import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createSignal } from 'solid-js';

import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { createPersonalKey, revokePersonalKey, rollPersonalKey } from './personal-keys.functions';
import type { Permission } from './personal-keys.functions';

export function createPersonalKeysViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [created, setCreated] = createSignal<string | null>(null);
  const [rolling, setRolling] = createSignal<{ id: string; name: string } | null>(null);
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
      (result) => {
        form.reset();
        setCreated(result.key);
        void invalidateAppData(router);
      },
    );
  };

  const confirmRoll = () => {
    const key = rolling();
    if (!key) {
      return;
    }
    return action.run(
      () => rollPersonalKey({ data: { id: key.id } }),
      (result) => {
        setRolling(null);
        setCreated(result.key);
        void invalidateAppData(router);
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
      () => {
        setRevoking(null);
        toast.success('Personal key revoked');
        void invalidateAppData(router);
      },
    );
  };

  return {
    pending: action.pending,
    error: action.error,
    create,
    created,
    dismissCreated: () => setCreated(null),
    rolling,
    openRoll: (key: { id: string; name: string }) => {
      action.clear();
      setRolling(key);
    },
    closeRoll: () => {
      action.clear();
      setRolling(null);
    },
    confirmRoll,
    revoking,
    openRevoke: (key: { id: string; name: string }) => {
      action.clear();
      setRevoking(key);
    },
    closeRevoke: () => {
      action.clear();
      setRevoking(null);
    },
    confirmRevoke,
  };
}
