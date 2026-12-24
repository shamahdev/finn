import { Link } from '@tanstack/solid-router';
import type { ParentProps } from 'solid-js';

import { ArrowRightIcon } from './icons';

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
      class={`flex min-w-0 flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs ${props.class ?? ''}`}
      aria-labelledby={props.id}
    >
      <div class="flex items-center justify-between gap-2">
        <h2 id={props.id} class="text-base font-semibold">
          {props.title}
        </h2>
        <Link
          to={props.to}
          search={props.search}
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
        >
          <span>{props.linkLabel ?? 'See all'}</span>
          <ArrowRightIcon class="size-3.5" />
        </Link>
      </div>
      {props.children}
    </section>
  );
}
