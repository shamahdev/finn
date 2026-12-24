import { Match, Show, Switch } from 'solid-js';

import akulakuLogo from '../../assets/brands/akulaku.webp';
import atomeLogo from '../../assets/brands/atome.webp';
import bcaLogo from '../../assets/brands/bca.webp';
import bluLogo from '../../assets/brands/blu.webp';
import bniLogo from '../../assets/brands/bni.webp';
import briLogo from '../../assets/brands/bri.webp';
import bsiLogo from '../../assets/brands/bsi.webp';
import danaLogo from '../../assets/brands/dana.webp';
import gopayLogo from '../../assets/brands/gopay.webp';
import indodanaLogo from '../../assets/brands/indodana.webp';
import jagoLogo from '../../assets/brands/jago.webp';
import jeniusLogo from '../../assets/brands/jenius.webp';
import kredivoLogo from '../../assets/brands/kredivo.webp';
import linkajaLogo from '../../assets/brands/linkaja.webp';
import mandiriLogo from '../../assets/brands/mandiri.webp';
import ovoLogo from '../../assets/brands/ovo.webp';
import seabankLogo from '../../assets/brands/seabank.webp';
import shopeepayLogo from '../../assets/brands/shopeepay.webp';
import spaylaterLogo from '../../assets/brands/spaylater.webp';
import type { AccountIcon } from '../../domain/account/account-presets';
import type { Lender } from '../../domain/debt/debt';
import { lenderPreset } from '../../domain/debt/debt-terms';

type BadgeSize = 'sm' | 'md' | 'lg';

// Large badges sit on coloured account cards, so their rim is light.
const sizeClasses: Record<BadgeSize, { box: string; glyph: string; rim: string }> = {
  sm: { box: 'size-5', glyph: 'size-3', rim: 'after:ring-black/10' },
  md: { box: 'size-9', glyph: 'size-4.5', rim: 'after:ring-black/10' },
  lg: { box: 'size-10', glyph: 'size-5', rim: 'after:ring-white/40' },
};

// Opaque square tiles with the mark centred, so a circle never crops it and it
// never sits on a badge of its own colour.
const presetLogos = new Map<string, string>([
  ['bca', bcaLogo],
  ['mandiri', mandiriLogo],
  ['bri', briLogo],
  ['bni', bniLogo],
  ['bsi', bsiLogo],
  ['jago', jagoLogo],
  ['seabank', seabankLogo],
  ['blu', bluLogo],
  ['jenius', jeniusLogo],
  ['gopay', gopayLogo],
  ['ovo', ovoLogo],
  ['dana', danaLogo],
  ['shopeepay', shopeepayLogo],
  ['linkaja', linkajaLogo],
  ['spaylater', spaylaterLogo],
  ['gopaylater', gopayLogo],
  ['kredivo', kredivoLogo],
  ['akulaku', akulakuLogo],
  ['atome', atomeLogo],
  ['indodana', indodanaLogo],
]);

// Tabler icons, like ./icons.tsx.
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
          <path d="M3 21l18 0" />
          <path d="M3 10l18 0" />
          <path d="M5 6l7 -3l7 3" />
          <path d="M4 10l0 11" />
          <path d="M20 10l0 11" />
          <path d="M8 14l0 3" />
          <path d="M12 14l0 3" />
          <path d="M16 14l0 3" />
        </Match>
        <Match when={props.icon === 'wallet'}>
          <path d="M17 8v-3a1 1 0 0 0 -1 -1h-10a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1 -1 1h-12a2 2 0 0 1 -2 -2v-12" />
          <path d="M20 12v4h-4a2 2 0 0 1 0 -4h4" />
        </Match>
        <Match when={props.icon === 'cash'}>
          <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
          <path d="M3 8a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -8" />
          <path d="M18 12h.01" />
          <path d="M6 12h.01" />
        </Match>
        <Match when={props.icon === 'card'}>
          <path d="M3 8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3l0 -8" />
          <path d="M3 10l18 0" />
          <path d="M7 15l.01 0" />
          <path d="M11 15l2 0" />
        </Match>
        <Match when={props.icon === 'phone'}>
          <path d="M6 5a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-14" />
          <path d="M11 4h2" />
          <path d="M12 17v.01" />
        </Match>
        <Match when={props.icon === 'piggy-bank'}>
          <path d="M15 11v.01" />
          <path d="M16 3l0 3.803a6.019 6.019 0 0 1 2.658 3.197h1.341a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-1.342a6.008 6.008 0 0 1 -1.658 2.473v2.027a1.5 1.5 0 0 1 -3 0v-.583a6.04 6.04 0 0 1 -1 .083h-4a6.04 6.04 0 0 1 -1 -.083v.583a1.5 1.5 0 0 1 -3 0v-2l0 -.027a6 6 0 0 1 4 -10.473h2.5l4.5 -3" />
        </Match>
        <Match when={props.icon === 'briefcase'}>
          <path d="M3 9a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -9" />
          <path d="M8 7v-2a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v2" />
          <path d="M12 12l0 .01" />
          <path d="M3 13a20 20 0 0 0 18 0" />
        </Match>
        <Match when={props.icon === 'gift'}>
          <path d="M3 9a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1l0 -2" />
          <path d="M12 8l0 13" />
          <path d="M19 12v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0 -5a4.8 8 0 0 1 4.5 5a4.8 8 0 0 1 4.5 -5a2.5 2.5 0 0 1 0 5" />
        </Match>
      </Switch>
    </svg>
  );
}

// White, unless it falls below the 3:1 contrast that icons need.
const iconColorOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  return 1.05 / (luminance + 0.05) >= 3 ? '#ffffff' : '#000000';
};

function BrandBadge(props: {
  preset?: string | null;
  icon: AccountIcon;
  color: string;
  size?: BadgeSize;
  // Drawn on a card of the same colour, so the glyph follows the card's ink.
  onCard?: boolean;
}) {
  const dims = () => sizeClasses[props.size ?? 'md'];
  const logo = () => (props.preset ? presetLogos.get(props.preset) : undefined);

  return (
    <Show
      when={logo()}
      fallback={
        <span
          class={`inline-flex shrink-0 items-center justify-center rounded-full ${dims().box}`}
          style={
            props.onCard
              ? { 'background-color': 'color-mix(in srgb, currentColor 14%, transparent)' }
              : { 'background-color': props.color, color: iconColorOn(props.color) }
          }
        >
          <AccountIconGlyph icon={props.icon} class={dims().glyph} />
        </span>
      }
    >
      {(src) => (
        <span
          class={`relative inline-flex shrink-0 overflow-hidden rounded-full after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-inset ${dims().rim} ${dims().box}`}
        >
          <img src={src()} alt="" aria-hidden="true" class="size-full object-cover" />
        </span>
      )}
    </Show>
  );
}

export function AccountBadge(props: {
  preset?: string | null;
  icon: AccountIcon;
  color: string;
  size?: BadgeSize;
  onCard?: boolean;
}) {
  return (
    <BrandBadge
      preset={props.preset}
      icon={props.icon}
      color={props.color}
      size={props.size}
      onCard={props.onCard}
    />
  );
}

export function LenderBadge(props: { lender: Lender; size?: BadgeSize }) {
  const resolved = () => {
    if ('preset' in props.lender) {
      const preset = lenderPreset(props.lender.preset);
      return {
        preset: props.lender.preset,
        icon: (preset?.kind === 'bank'
          ? 'bank'
          : preset?.kind === 'person'
            ? 'wallet'
            : 'card') as AccountIcon,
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
