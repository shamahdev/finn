import { Toast, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/solid/toast';
import { Show } from 'solid-js';
import type { ParentProps } from 'solid-js';

import { AlertCircleIcon, CheckCircleIcon } from './icons';

type UiSlot = ParentProps['children'];

export type PillTone = 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';

const toneClasses: Record<PillTone, string> = {
  neutral: 'bg-(--ui-muted) text-(--ui-muted-foreground)',
  positive: 'bg-(--finn-positive-bg) text-(--finn-positive)',
  warning: 'bg-(--finn-warning-bg) text-(--finn-warning)',
  danger: 'bg-(--finn-danger-bg) text-(--finn-danger)',
  accent: 'bg-(--ui-muted) text-(--ui-foreground)',
};

export function StatusPill(props: ParentProps<{ tone?: PillTone; class?: string }>) {
  return (
    <span
      class={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${toneClasses[props.tone ?? 'neutral']} ${props.class ?? ''}`}
    >
      {props.children}
    </span>
  );
}

// Each slot is read once: reading it again would create its elements twice and
// break hydration.
// The page title lives in the top bar (each route's `staticData.title`). This row
// says which period or tab the page shows, beside the controls that change it.
export function PageHeader(props: {
  heading?: string;
  detail?: string;
  badge?: UiSlot;
  navigation?: UiSlot;
  actions?: UiSlot;
}) {
  return (
    <div class="flex flex-wrap items-center gap-x-2 gap-y-2.5 sm:gap-y-3">
      <div class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <Show when={props.heading}>
          <p class="truncate text-lg font-semibold tracking-tight">{props.heading}</p>
        </Show>
        <div
          class={`flex min-w-0 flex-wrap items-center gap-2 ${props.detail ? 'max-sm:basis-full' : ''}`}
        >
          <Show when={props.detail}>
            <p class="text-sm text-(--ui-muted-foreground)">{props.detail}</p>
          </Show>
          <Show when={props.badge}>{(badge) => <>{badge()}</>}</Show>
        </div>
      </div>
      <Show when={props.navigation}>
        {(navigation) => <div class="shrink-0">{navigation()}</div>}
      </Show>
      <Show when={props.actions}>
        {(actions) => <div class="w-full sm:w-auto">{actions()}</div>}
      </Show>
    </div>
  );
}

export function EmptyState(props: {
  icon: UiSlot;
  title: string;
  description: string;
  action?: UiSlot;
  class?: string;
}) {
  return (
    <div
      class={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-(--ui-border) bg-(--ui-surface) px-4 py-8 text-center sm:px-6 sm:py-10 ${props.class ?? ''}`}
    >
      <div class="flex size-11 items-center justify-center rounded-full bg-(--ui-muted) text-(--ui-foreground)">
        {props.icon}
      </div>
      <div class="flex max-w-sm flex-col gap-1">
        <h2 class="text-base font-semibold text-(--ui-foreground)">{props.title}</h2>
        <p class="text-sm text-(--ui-muted-foreground)">{props.description}</p>
      </div>
      <Show when={props.action}>
        {(action) => (
          <div class="mt-1 flex flex-wrap items-center justify-center gap-2">{action()}</div>
        )}
      </Show>
    </div>
  );
}

export function AppToastRegion() {
  return (
    <ToastRegion>
      {() => (
        <Toast class="flex items-center gap-2.5 rounded-xl border border-(--ui-border) bg-(--ui-surface) px-4 py-3 text-sm shadow-md">
          <CheckCircleIcon class="hidden size-4 shrink-0 text-(--finn-positive) in-data-[type=success]:block" />
          <AlertCircleIcon class="hidden size-4 shrink-0 text-(--finn-danger) in-data-[type=error]:block" />
          <div class="flex min-w-0 flex-1 flex-col">
            <ToastTitle class="font-medium text-(--ui-foreground)" />
            <ToastDescription class="text-xs text-(--ui-muted-foreground)" />
          </div>
        </Toast>
      )}
    </ToastRegion>
  );
}
