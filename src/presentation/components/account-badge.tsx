import { Switch, Match } from 'solid-js';

import type { AccountIcon } from '../../domain/account/account-presets';

export function AccountIconGlyph(props: { icon: AccountIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="size-5"
    >
      <Switch>
        <Match when={props.icon === 'bank'}>
          <path d="M3 10 12 4l9 6" />
          <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" />
          <path d="M3 20h18" />
        </Match>
        <Match when={props.icon === 'wallet'}>
          <rect x="3" y="6" width="18" height="14" rx="2" />
          <path d="M3 10h18" />
          <circle cx="16.5" cy="15" r="1" />
        </Match>
        <Match when={props.icon === 'cash'}>
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
        </Match>
        <Match when={props.icon === 'card'}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M6 15h4" />
        </Match>
        <Match when={props.icon === 'phone'}>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M11 18h2" />
        </Match>
        <Match when={props.icon === 'piggy-bank'}>
          <path d="M5 11a7 6 0 0 1 13-2h2v4l-2 1v3h-3v-2H9v2H6v-3.5A6 6 0 0 1 5 11Z" />
          <path d="M10 7h3" />
        </Match>
        <Match when={props.icon === 'briefcase'}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18" />
        </Match>
        <Match when={props.icon === 'gift'}>
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M5 12v8h14v-8M12 8v12" />
          <path d="M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0" />
        </Match>
      </Switch>
    </svg>
  );
}

// Picks black or white for the icon, whichever contrasts more with the colour.
const iconColorOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
};

export function AccountBadge(props: { icon: AccountIcon; color: string }) {
  return (
    <span
      class="inline-flex size-9 shrink-0 items-center justify-center rounded-full"
      style={{ 'background-color': props.color, color: iconColorOn(props.color) }}
    >
      <AccountIconGlyph icon={props.icon} />
    </span>
  );
}
