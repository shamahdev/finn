import { Show } from 'solid-js';

import { AlertCircleIcon, CheckCircleIcon } from './icons';

export function FormMessage(props: { error: string; notice?: string }) {
  return (
    <>
      <Show when={props.error}>
        <div
          role="alert"
          class="flex items-start gap-2 rounded-xl border border-(--finn-danger)/20 bg-(--finn-danger-bg) px-3 py-2.5 text-sm text-(--finn-danger)"
        >
          <AlertCircleIcon class="mt-0.5 size-4 shrink-0" />
          <span>{props.error}</span>
        </div>
      </Show>
      <Show when={props.notice}>
        <div
          role="status"
          class="flex items-start gap-2 rounded-xl border border-(--finn-positive)/20 bg-(--finn-positive-bg) px-3 py-2.5 text-sm text-(--finn-positive)"
        >
          <CheckCircleIcon class="mt-0.5 size-4 shrink-0" />
          <span>{props.notice}</span>
        </div>
      </Show>
    </>
  );
}
