import { Match, Show, Switch } from 'solid-js';

import type { AccountIcon } from '../../domain/account/account-presets';
import type { Lender } from '../../domain/debt/debt';
import { lenderPreset } from '../../domain/debt/debt-terms';

type BadgeSize = 'sm' | 'md';

const sizeClasses: Record<BadgeSize, { box: string; glyph: string }> = {
  sm: { box: 'size-5', glyph: 'size-3.5' },
  md: { box: 'size-9', glyph: 'size-5' },
};

export function AccountIconGlyph(props: { icon: AccountIcon; class?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class ?? 'size-5'}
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

const brandPresetIds = new Set([
  'bca',
  'mandiri',
  'bri',
  'bni',
  'bsi',
  'jago',
  'seabank',
  'blu',
  'jenius',
  'gopay',
  'ovo',
  'dana',
  'shopeepay',
  'linkaja',
  'spaylater',
  'gopaylater',
  'kredivo',
  'akulaku',
  'atome',
  'indodana',
  'person',
]);

function PresetBrandGlyph(props: { preset: string; class?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class={props.class ?? 'size-5'}>
      <Switch>
        <Match when={props.preset === 'bca'}>
          <path
            d="M4.5 14.5c2.2-3.8 5.4-5.8 7.5-5.8 2.1 0 5.3 2 7.5 5.8-2.4-1.3-4.9-2-7.5-2s-5.1.7-7.5 2Z"
            fill="currentColor"
          />
          <circle cx="12" cy="15.5" r="2.2" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'mandiri'}>
          <path
            d="M4 13.5c3.5-3.2 6.8-3.2 10.2 0 1.8 1.6 3.7 1.7 5.8.2-1.8 2.8-4.4 3.4-6.9 1.3-2.5-2.1-4.8-2-9.1-1.5Z"
            fill="#ffb81c"
          />
          <path
            d="M5.5 10.5V7h2l2 2.4L11.5 7h2v3.5h-1.6V8.9L10 11h-.9L7.1 8.9v1.6H5.5Z"
            fill="currentColor"
          />
        </Match>
        <Match when={props.preset === 'bri'}>
          <rect
            x="4"
            y="6"
            width="16"
            height="12"
            rx="2.5"
            stroke="currentColor"
            stroke-width="2"
          />
          <path
            d="M8 9.5h3.2a1.4 1.4 0 0 1 0 2.8H8V9.5Zm0 2.8h3.6a1.4 1.4 0 0 1 0 2.7H8v-2.7Zm7.5-2.8v5.5"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </Match>
        <Match when={props.preset === 'bni'}>
          <path
            d="M6 15.5V8.5h4.2a2 2 0 0 1 0 4H6m4.5 0a2 2 0 0 1 0 3H6"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M15 8.5v7l3.5-7v7"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </Match>
        <Match when={props.preset === 'bsi'}>
          <path
            d="M12 4.5 14 9l4.5.5-3.4 3 .9 4.5L12 14.7 8 17l.9-4.5-3.4-3L10 9l2-4.5Z"
            fill="#fbbf24"
          />
          <path d="M6 19.5h12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </Match>
        <Match when={props.preset === 'jago'}>
          <path
            d="M14.5 5.5v8.2a3.5 3.5 0 1 1-7 0"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
          />
          <circle cx="14.5" cy="5.5" r="1.4" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'seabank'}>
          <path
            d="M4.5 10.5c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0l1.8-1.4"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
          />
          <path
            d="M4.5 15c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0l1.8-1.4"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
          />
        </Match>
        <Match when={props.preset === 'blu'}>
          <path
            d="M8.5 5v11.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <circle cx="16.5" cy="7" r="1.6" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'jenius'}>
          <path
            d="M13.5 9.5v6.5a3 3 0 0 1-5.5 1.7"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          />
          <circle cx="13.5" cy="5.5" r="1.8" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'gopay' || props.preset === 'gopaylater'}>
          <rect
            x="4"
            y="6"
            width="16"
            height="12"
            rx="4"
            stroke="currentColor"
            stroke-width="2.2"
          />
          <circle cx="15" cy="12" r="2" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'ovo'}>
          <circle cx="12" cy="12" r="6.2" stroke="currentColor" stroke-width="2.8" />
          <circle cx="12" cy="12" r="2.1" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'dana'}>
          <path
            d="M5 9.5c2.5-2 5-2 7 0s4.5 2 7 0v5c-2.5 2-5 2-7 0s-4.5-2-7 0v-5Z"
            fill="currentColor"
          />
        </Match>
        <Match when={props.preset === 'shopeepay' || props.preset === 'spaylater'}>
          <path
            d="M8.5 8a3.5 3.5 0 0 1 7 0"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
          <rect
            x="5"
            y="8"
            width="14"
            height="11.5"
            rx="2.5"
            stroke="currentColor"
            stroke-width="2"
          />
          <path
            d="M14.2 11.4c-.7-.5-1.5-.6-2.2-.4-.8.2-1.3.7-1.2 1.3.1.7.9 1 2 1.3 1 .3 1.7.7 1.7 1.5 0 .9-.9 1.6-2.2 1.6-.9 0-1.7-.3-2.3-.8"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </Match>
        <Match when={props.preset === 'linkaja'}>
          <path
            d="M7 6.5v10h4.5M14 16.5l2.5-9 2.5 9m-4.2-3h3.4"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </Match>
        <Match when={props.preset === 'kredivo'}>
          <path
            d="M7.5 5.5v13M16.5 6l-6.5 6 6.5 6"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </Match>
        <Match when={props.preset === 'akulaku'}>
          <path
            d="M6.5 18 12 6l5.5 12M8.8 14h6.4"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </Match>
        <Match when={props.preset === 'atome'}>
          <path
            d="M7 17.5 12 6l5 11.5M9 14h6"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="17.5" cy="7.5" r="1.5" fill="currentColor" />
        </Match>
        <Match when={props.preset === 'indodana'}>
          <path d="M12 6v12" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
          <circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.8" />
        </Match>
        <Match when={props.preset === 'person'}>
          <circle cx="12" cy="8.5" r="3.2" stroke="currentColor" stroke-width="2" />
          <path
            d="M6 19a6 6 0 0 1 12 0"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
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

function BrandBadge(props: {
  preset?: string | null;
  icon: AccountIcon;
  color: string;
  size?: BadgeSize;
}) {
  const dims = () => sizeClasses[props.size ?? 'md'];
  const hasBrand = () => Boolean(props.preset && brandPresetIds.has(props.preset));

  return (
    <span
      class={`inline-flex shrink-0 items-center justify-center rounded-full ${dims().box}`}
      style={{ 'background-color': props.color, color: iconColorOn(props.color) }}
    >
      <Show
        when={hasBrand()}
        fallback={<AccountIconGlyph icon={props.icon} class={dims().glyph} />}
      >
        <PresetBrandGlyph preset={props.preset ?? ''} class={dims().glyph} />
      </Show>
    </span>
  );
}

export function AccountBadge(props: {
  preset?: string | null;
  icon: AccountIcon;
  color: string;
  size?: BadgeSize;
}) {
  return (
    <BrandBadge preset={props.preset} icon={props.icon} color={props.color} size={props.size} />
  );
}

export function LenderBadge(props: { lender: Lender; size?: BadgeSize }) {
  const resolved = () => {
    if ('preset' in props.lender) {
      const preset = lenderPreset(props.lender.preset);
      return {
        preset: props.lender.preset,
        icon: (preset?.kind === 'bank' ? 'bank' : 'card') as AccountIcon,
        color: preset?.color ?? '#475569',
      };
    }
    return { preset: null, icon: props.lender.icon, color: props.lender.color };
  };

  return (
    <BrandBadge
      preset={resolved().preset}
      icon={resolved().icon}
      color={resolved().color}
      size={props.size}
    />
  );
}
