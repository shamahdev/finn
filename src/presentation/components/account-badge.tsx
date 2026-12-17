import { Match, Show, Switch } from 'solid-js';

import akulakuLogo from '../../assets/brands/akulaku.png';
import atomeLogo from '../../assets/brands/atome.png';
import bcaLogo from '../../assets/brands/bca.png';
import bluLogo from '../../assets/brands/blu.png';
import bniLogo from '../../assets/brands/bni.png';
import briLogo from '../../assets/brands/bri.png';
import bsiLogo from '../../assets/brands/bsi.png';
import danaLogo from '../../assets/brands/dana.png';
import gopayLogo from '../../assets/brands/gopay.png';
import indodanaLogo from '../../assets/brands/indodana.png';
import jagoLogo from '../../assets/brands/jago.png';
import jeniusLogo from '../../assets/brands/jenius.png';
import kredivoLogo from '../../assets/brands/kredivo.png';
import linkajaLogo from '../../assets/brands/linkaja.webp';
import mandiriLogo from '../../assets/brands/mandiri.png';
import ovoLogo from '../../assets/brands/ovo.png';
import seabankLogo from '../../assets/brands/seabank.png';
import shopeepayLogo from '../../assets/brands/shopeepay.png';
import spaylaterLogo from '../../assets/brands/spaylater.png';
import type { AccountIcon } from '../../domain/account/account-presets';
import type { Lender } from '../../domain/debt/debt';
import { lenderPreset } from '../../domain/debt/debt-terms';

type BadgeSize = 'sm' | 'md' | 'lg';

const sizeClasses: Record<BadgeSize, { box: string; glyph: string }> = {
  sm: { box: 'size-5', glyph: 'size-3' },
  md: { box: 'size-9', glyph: 'size-4.5' },
  lg: { box: 'size-10', glyph: 'size-5' },
};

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
  const logo = () => (props.preset ? presetLogos.get(props.preset) : undefined);

  return (
    <Show
      when={logo()}
      fallback={
        <span
          class={`inline-flex shrink-0 items-center justify-center rounded-full ${dims().box}`}
          style={{ 'background-color': props.color, color: iconColorOn(props.color) }}
        >
          <AccountIconGlyph icon={props.icon} class={dims().glyph} />
        </span>
      }
    >
      {(src) => (
        <span
          class={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-inset ring-black/10 ${dims().box}`}
          style={{ 'background-color': props.color }}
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
