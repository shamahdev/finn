import { Show } from 'solid-js';

export function FormMessage(props: { error: string; notice?: string }) {
  return (
    <>
      <Show when={props.error}>
        <p role="alert" class="text-sm text-(--ui-destructive)">
          {props.error}
        </p>
      </Show>
      <Show when={props.notice}>
        <p role="status" class="text-sm text-(--ui-muted-foreground)">
          {props.notice}
        </p>
      </Show>
    </>
  );
}
