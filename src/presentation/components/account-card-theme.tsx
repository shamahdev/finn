import { Show } from 'solid-js';
import type { ParentProps } from 'solid-js';

import type { AccountIcon, AccountPresetId } from '../../domain/account/account-presets';
import { isAccountPresetId } from '../../domain/account/account-presets';
import { AccountBadge, AccountIconGlyph } from './account-badge';
import { ImportMark } from './import-mark';
import { maskAccountNumberDisplay } from './privacy-context';

export type AccountBrandTheme = {
  readonly background: string;
  readonly ink: 'light' | 'dark';
  readonly tagline: string;
};

const brandThemes: Record<AccountPresetId, AccountBrandTheme> = {
  bca: {
    background: '#0058a8',
    ink: 'light',
    tagline: 'Bank Central Asia',
  },
  mandiri: {
    background: '#003d79',
    ink: 'light',
    tagline: 'Bank Mandiri',
  },
  bri: {
    background: '#00529c',
    ink: 'light',
    tagline: 'Bank Rakyat Indonesia',
  },
  bni: {
    background: '#007580',
    ink: 'light',
    tagline: 'Bank Negara Indonesia',
  },
  bsi: {
    background: '#007a75',
    ink: 'light',
    tagline: 'Bank Syariah Indonesia',
  },
  jago: {
    background: '#ffab00',
    ink: 'dark',
    tagline: 'Bank Jago',
  },
  seabank: {
    background: '#c8401b',
    ink: 'light',
    tagline: 'SeaBank',
  },
  blu: {
    background: '#0a7a83',
    ink: 'light',
    tagline: 'blu by BCA Digital',
  },
  jenius: {
    background: '#e0f2fe',
    ink: 'dark',
    tagline: 'Jenius m-Card',
  },
  gopay: {
    background: '#00789e',
    ink: 'light',
    tagline: 'GoPay',
  },
  ovo: {
    background: '#4c3494',
    ink: 'light',
    tagline: 'OVO',
  },
  dana: {
    background: '#0e6ac0',
    ink: 'light',
    tagline: 'DANA',
  },
  shopeepay: {
    background: '#c9361c',
    ink: 'light',
    tagline: 'ShopeePay',
  },
  linkaja: {
    background: '#c81e22',
    ink: 'light',
    tagline: 'LinkAja',
  },
  cash: {
    background: '#056b4c',
    ink: 'light',
    tagline: 'Cash wallet',
  },
};

// Picks the ink with the higher contrast on a flat card colour.
const needsDarkInk = (hex: string): boolean => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  return luminance > 0.179;
};

export const accountBrandTheme = (
  preset: string | null | undefined,
  color: string,
): AccountBrandTheme => {
  if (preset && isAccountPresetId(preset)) {
    return brandThemes[preset];
  }
  return {
    background: color,
    ink: needsDarkInk(color) ? 'dark' : 'light',
    tagline: 'Custom account',
  };
};

// A flat, single-colour card in the ID-1 bank card ratio (85.6 by 54 mm).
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
      style={{ 'background-color': theme().background }}
      class={`relative aspect-[1.586/1] min-h-44 w-full overflow-hidden rounded-2xl shadow-sm ring-1 ring-inset ${
        theme().ink === 'dark' ? 'ring-black/10' : 'ring-white/15'
      } ${inkClass()} ${props.class ?? ''}`}
    >
      <div class="relative flex h-full flex-col justify-between">{props.children}</div>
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
    theme().ink === 'dark' ? 'bg-black/10 text-[#191815]' : 'bg-white/18 text-white';

  return (
    <Show
      when={!props.placeholder}
      fallback={
        <div class="mx-auto flex aspect-[1.586/1] w-full max-w-xs flex-col justify-between rounded-2xl border border-dashed border-(--ui-input) bg-(--ui-background) p-4">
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
      <AccountCardSurface preset={props.preset} color={props.color} class="mx-auto max-w-xs p-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-2.5">
            <AccountBadge
              preset={props.preset}
              icon={props.icon}
              color={props.color}
              size="lg"
              onCard
            />
            <div class="flex min-w-0 flex-col">
              <span class="flex min-w-0 items-center gap-1 text-sm font-semibold tracking-tight">
                <span class="truncate">{props.name}</span>
                <ImportMark account={props} class={mutedInk()} />
              </span>
              <span class={`truncate text-[11px] ${mutedInk()}`}>
                {props.label?.trim() || props.subtitle}
              </span>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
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
