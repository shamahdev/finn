import { Link } from '@tanstack/solid-router';
import type { ParentProps } from 'solid-js';

export function SectionCard(
  props: ParentProps<{
    title: string;
    to: string;
    search?: Record<string, string | undefined>;
    linkLabel?: string;
    id: string;
    class?: string;
  }>,
) {
  return (
    <section
      class={`finn-card flex min-w-0 flex-col gap-4 p-4 sm:p-5 ${props.class ?? ''}`}
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id={props.id} class="text-base font-semibold">
          {props.title}
        </h2>
        <Link
          to={props.to}
          search={props.search}
          class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          {props.linkLabel ?? 'See all'}
        </Link>
      </div>
      {props.children}
    </section>
  );
}
