import { Show } from 'solid-js';

// A Transaction's note after a separator, in italics when Finn recorded the
// Transaction itself.
export function TransactionNote(props: {
  transaction: { readonly note: string; readonly generated?: boolean };
}) {
  return (
    <Show when={props.transaction.note}>
      {(note) => (
        <>
          {' · '}
          <span class={props.transaction.generated ? 'italic' : undefined}>{note()}</span>
        </>
      )}
    </Show>
  );
}
