import { Match, Show, Switch } from 'solid-js';
import type { ParentProps } from 'solid-js';

import type { AccountIcon, AccountPresetId } from '../../domain/account/account-presets';
import { isAccountPresetId } from '../../domain/account/account-presets';
import { AccountBadge, AccountIconGlyph } from './account-badge';
import { ContactlessIcon } from './icons';
import { maskAccountNumberDisplay } from './privacy-context';

type BrandPattern = 'waves' | 'arcs' | 'ribbon' | 'orbs' | 'lattice' | 'banknote' | 'stripes';

export type AccountBrandTheme = {
  readonly background: string;
  readonly ink: 'light' | 'dark';
  readonly accent: string;
  readonly pattern: BrandPattern;
  readonly tagline: string;
};

const brandThemes: Record<AccountPresetId, AccountBrandTheme> = {
  bca: {
    background: 'linear-gradient(135deg, #003380 0%, #0058a8 58%, #0074cc 100%)',
    ink: 'light',
    accent: '#60a5fa',
    pattern: 'ribbon',
    tagline: 'Bank Central Asia',
  },
  mandiri: {
    background: 'linear-gradient(135deg, #00244d 0%, #003d79 62%, #065196 100%)',
    ink: 'light',
    accent: '#ffb703',
    pattern: 'waves',
    tagline: 'Bank Mandiri',
  },
  bri: {
    background: 'linear-gradient(135deg, #003166 0%, #00529c 60%, #0c68b8 100%)',
    ink: 'light',
    accent: '#f37021',
    pattern: 'arcs',
    tagline: 'Bank Rakyat Indonesia',
  },
  bni: {
    background: 'linear-gradient(135deg, #005e6a 0%, #007580 54%, #e85820 118%)',
    ink: 'light',
    accent: '#fb923c',
    pattern: 'ribbon',
    tagline: 'Bank Negara Indonesia',
  },
  bsi: {
    background: 'linear-gradient(135deg, #005c58 0%, #007d78 58%, #00948e 100%)',
    ink: 'light',
    accent: '#f5b82e',
    pattern: 'lattice',
    tagline: 'Bank Syariah Indonesia',
  },
  jago: {
    background: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 58%, #7c3aed 100%)',
    ink: 'light',
    accent: '#f4b223',
    pattern: 'orbs',
    tagline: 'Bank Jago',
  },
  seabank: {
    background: 'linear-gradient(135deg, #c23616 0%, #e14b23 58%, #f3622f 100%)',
    ink: 'light',
    accent: '#fde68a',
    pattern: 'waves',
    tagline: 'SeaBank',
  },
  blu: {
    background: 'linear-gradient(135deg, #006494 0%, #0082ba 58%, #0d99d6 100%)',
    ink: 'light',
    accent: '#7dd3fc',
    pattern: 'orbs',
    tagline: 'blu by BCA Digital',
  },
  jenius: {
    background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 58%, #e0f2fe 100%)',
    ink: 'dark',
    accent: '#00a9e0',
    pattern: 'stripes',
    tagline: 'Jenius m-Card',
  },
  gopay: {
    background: 'linear-gradient(135deg, #006b8f 0%, #0088b3 58%, #00a1cc 100%)',
    ink: 'light',
    accent: '#4ade80',
    pattern: 'orbs',
    tagline: 'GoPay',
  },
  ovo: {
    background: 'linear-gradient(135deg, #2d1b63 0%, #4c3494 58%, #6344b8 100%)',
    ink: 'light',
    accent: '#c4b5fd',
    pattern: 'arcs',
    tagline: 'OVO',
  },
  dana: {
    background: 'linear-gradient(135deg, #0959a8 0%, #0e76d1 58%, #168eeb 100%)',
    ink: 'light',
    accent: '#93c5fd',
    pattern: 'waves',
    tagline: 'DANA',
  },
  shopeepay: {
    background: 'linear-gradient(135deg, #b92c14 0%, #d93f22 58%, #ed5532 100%)',
    ink: 'light',
    accent: '#fed7aa',
    pattern: 'stripes',
    tagline: 'ShopeePay',
  },
  linkaja: {
    background: 'linear-gradient(135deg, #99161a 0%, #c81e22 58%, #df292e 100%)',
    ink: 'light',
    accent: '#fca5a5',
    pattern: 'arcs',
    tagline: 'LinkAja',
  },
  cash: {
    background: 'linear-gradient(135deg, #044a35 0%, #056b4c 58%, #05855e 100%)',
    ink: 'light',
    accent: '#a7f3d0',
    pattern: 'banknote',
    tagline: 'Cash wallet',
  },
};

const isDarkInk = (hex: string): boolean => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  return luminance > 0.42;
};

export const accountBrandTheme = (
  preset: string | null | undefined,
  color: string,
): AccountBrandTheme => {
  if (preset && isAccountPresetId(preset)) {
    return brandThemes[preset];
  }
  return {
    background: `linear-gradient(135deg, color-mix(in srgb, ${color} 78%, #000000) 0%, ${color} 60%, color-mix(in srgb, ${color} 82%, #ffffff) 100%)`,
    ink: isDarkInk(color) ? 'dark' : 'light',
    accent: `color-mix(in srgb, ${color} 45%, #ffffff)`,
    pattern: 'arcs',
    tagline: 'Custom account',
  };
};

function BrandArtwork(props: { pattern: BrandPattern; accent: string; ink: 'light' | 'dark' }) {
  const strokeColor = () =>
    props.ink === 'dark' ? 'rgb(25 24 21 / 0.12)' : 'rgb(255 255 255 / 0.14)';
  const fillSoft = () =>
    props.ink === 'dark' ? 'rgb(25 24 21 / 0.06)' : 'rgb(255 255 255 / 0.08)';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 180"
      preserveAspectRatio="none"
      class="pointer-events-none absolute inset-0 size-full"
    >
      <Switch>
        <Match when={props.pattern === 'ribbon'}>
          <path d="M190 -20 L340 -20 L250 195 L110 195 Z" fill={fillSoft()} />
          <path d="M245 -20 L350 -20 L285 195 L220 195 Z" fill={props.accent} fill-opacity="0.22" />
        </Match>
        <Match when={props.pattern === 'waves'}>
          <path
            d="M-10 132 C70 96, 150 164, 240 116 C280 94, 305 104, 330 96 L330 190 L-10 190 Z"
            fill={fillSoft()}
          />
          <path
            d="M-10 152 C85 118, 170 176, 265 130 C295 116, 312 120, 330 116"
            fill="none"
            stroke={props.accent}
            stroke-opacity="0.45"
            stroke-width="2.5"
          />
        </Match>
        <Match when={props.pattern === 'arcs'}>
          <circle cx="280" cy="30" r="92" fill="none" stroke={strokeColor()} stroke-width="1.5" />
          <circle
            cx="280"
            cy="30"
            r="60"
            fill="none"
            stroke={props.accent}
            stroke-opacity="0.32"
            stroke-width="2"
          />
          <circle cx="280" cy="30" r="30" fill={props.accent} fill-opacity="0.18" />
        </Match>
        <Match when={props.pattern === 'orbs'}>
          <circle cx="275" cy="28" r="68" fill={props.accent} fill-opacity="0.22" />
          <circle cx="235" cy="148" r="46" fill={fillSoft()} />
          <circle cx="275" cy="28" r="96" fill="none" stroke={strokeColor()} stroke-width="1.25" />
        </Match>
        <Match when={props.pattern === 'lattice'}>
          <path
            d="M210 10 L250 50 L210 90 L170 50 Z M265 65 L305 105 L265 145 L225 105 Z M265 -20 L305 20 L265 60 L225 20 Z"
            fill="none"
            stroke={props.accent}
            stroke-opacity="0.3"
            stroke-width="1.5"
          />
          <circle cx="265" cy="65" r="24" fill={fillSoft()} />
        </Match>
        <Match when={props.pattern === 'banknote'}>
          <rect
            x="10"
            y="10"
            width="300"
            height="160"
            rx="14"
            fill="none"
            stroke={strokeColor()}
            stroke-width="1.25"
            stroke-dasharray="4 4"
          />
          <circle cx="265" cy="95" r="56" fill="none" stroke={strokeColor()} stroke-width="1.25" />
          <circle
            cx="265"
            cy="95"
            r="38"
            fill="none"
            stroke={props.accent}
            stroke-opacity="0.3"
            stroke-width="1.5"
          />
        </Match>
        <Match when={props.pattern === 'stripes'}>
          <path
            d="M175 -10 L245 -10 L165 190 L95 190 Z M255 -10 L305 -10 L225 190 L175 190 Z"
            fill={fillSoft()}
          />
          <path d="M235 -10 L250 -10 L170 190 L155 190 Z" fill={props.accent} fill-opacity="0.28" />
        </Match>
      </Switch>
    </svg>
  );
}

export function AccountCardSurface(
  props: ParentProps<{
    preset?: string | null;
    color: string;
    class?: string;
  }>,
) {
  const theme = () => accountBrandTheme(props.preset, props.color);
  const inkClass = () => (theme().ink === 'dark' ? 'text-[#191815]' : 'text-white');

  return (
    <div
      style={{ background: theme().background }}
      class={`relative overflow-hidden rounded-2xl shadow-sm ring-1 ring-inset ${
        theme().ink === 'dark' ? 'ring-black/10' : 'ring-white/15'
      } ${inkClass()} ${props.class ?? ''}`}
    >
      <BrandArtwork pattern={theme().pattern} accent={theme().accent} ink={theme().ink} />
      <div class="relative z-10 flex h-full flex-col justify-between">{props.children}</div>
    </div>
  );
}

export function AccountCardPreview(props: {
  preset?: string | null;
  icon: AccountIcon;
  color: string;
  name: string;
  subtitle: string;
  currency: string;
  label?: string | null;
  accountNumber?: string | null;
  placeholder?: boolean;
}) {
  const theme = () => accountBrandTheme(props.preset, props.color);
  const mutedInk = () => (theme().ink === 'dark' ? 'text-[#191815]/70' : 'text-white/75');
  const pillClass = () =>
    theme().ink === 'dark'
      ? 'bg-black/10 text-[#191815]'
      : 'bg-white/18 text-white backdrop-blur-xs';

  return (
    <Show
      when={!props.placeholder}
      fallback={
        <div class="flex aspect-[1.586/1] max-h-44 flex-col justify-between rounded-2xl border border-dashed border-(--ui-input) bg-(--ui-background) p-4">
          <div class="flex items-center justify-between gap-2">
            <span
              aria-hidden="true"
              class="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed border-(--ui-input) bg-(--ui-surface) text-(--ui-muted-foreground)"
            >
              <AccountIconGlyph icon="bank" class="size-4" />
            </span>
            <span class="rounded-full bg-(--ui-muted) px-2.5 py-0.5 text-[11px] font-medium text-(--ui-muted-foreground)">
              {props.currency}
            </span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-semibold text-(--ui-muted-foreground)">{props.name}</span>
            <span class="text-xs text-(--ui-muted-foreground)">{props.subtitle}</span>
          </div>
        </div>
      }
    >
      <AccountCardSurface
        preset={props.preset}
        color={props.color}
        class="aspect-[1.586/1] max-h-44 p-4"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-2.5">
            <AccountBadge preset={props.preset} icon={props.icon} color={props.color} size="lg" />
            <div class="flex min-w-0 flex-col">
              <span class="truncate text-sm font-semibold tracking-tight">{props.name}</span>
              <span class={`truncate text-[11px] ${mutedInk()}`}>
                {props.label?.trim() || props.subtitle}
              </span>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <Show when={props.preset !== 'cash'}>
              <ContactlessIcon class={`size-4 ${mutedInk()}`} />
            </Show>
            <span class={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pillClass()}`}>
              {props.currency}
            </span>
          </div>
        </div>
        <div class="mt-4 flex items-end justify-between gap-2">
          <span class={`font-mono text-xs tracking-wider tabular-nums ${mutedInk()}`}>
            {props.accountNumber?.trim()
              ? maskAccountNumberDisplay(props.accountNumber.trim())
              : theme().tagline}
          </span>
          <Show when={props.label?.trim()}>
            {(lbl) => (
              <span
                class={`max-w-[45%] truncate rounded-full px-2 py-0.5 text-[10px] font-medium ${pillClass()}`}
              >
                {lbl()}
              </span>
            )}
          </Show>
        </div>
      </AccountCardSurface>
    </Show>
  );
}
