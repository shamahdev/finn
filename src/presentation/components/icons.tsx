import type { ParentProps } from 'solid-js';

// Paths come from Tabler Icons 3.61.0 (https://tabler.io/icons), MIT License,
// Copyright (c) 2020-2026 Paweł Kuna. They are inlined because Tabler's Solid package needs Solid 1.
type IconProps = { class?: string };

function SvgIcon(props: ParentProps<IconProps>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class ?? 'size-4'}
    >
      {props.children}
    </svg>
  );
}

function FilledSvgIcon(props: ParentProps<IconProps>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class={props.class ?? 'size-4'}>
      {props.children}
    </svg>
  );
}

export const HomeIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M5 12l-2 0l9 -9l9 9l-2 0" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" />
    <path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />
  </SvgIcon>
);

export const HomeFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M12.707 2.293l9 9c.63 .63 .184 1.707 -.707 1.707h-1v6a3 3 0 0 1 -3 3h-1v-7a3 3 0 0 0 -2.824 -2.995l-.176 -.005h-2a3 3 0 0 0 -3 3v7h-1a3 3 0 0 1 -3 -3v-6h-1c-.89 0 -1.337 -1.077 -.707 -1.707l9 -9a1 1 0 0 1 1.414 0m.293 11.707a1 1 0 0 1 1 1v7h-4v-7a1 1 0 0 1 .883 -.993l.117 -.007z" />
  </FilledSvgIcon>
);

export const ArrowLeftRightIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M21 17l-18 0" />
    <path d="M6 10l-3 -3l3 -3" />
    <path d="M3 7l18 0" />
    <path d="M18 20l3 -3l-3 -3" />
  </SvgIcon>
);

// The arrows have no area to fill, so the selected version is a heavier stroke.
export const ArrowLeftRightBoldIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <g stroke-width="3">
      <path d="M21 17l-18 0" />
      <path d="M6 10l-3 -3l3 -3" />
      <path d="M3 7l18 0" />
      <path d="M18 20l3 -3l-3 -3" />
    </g>
  </SvgIcon>
);

export const WalletCardsIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M17 8v-3a1 1 0 0 0 -1 -1h-10a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1 -1 1h-12a2 2 0 0 1 -2 -2v-12" />
    <path d="M20 12v4h-4a2 2 0 0 1 0 -4h4" />
  </SvgIcon>
);

export const RepeatIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3" />
    <path d="M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3" />
  </SvgIcon>
);

export const BanknoteIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
    <path d="M3 8a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -8" />
    <path d="M18 12h.01" />
    <path d="M6 12h.01" />
  </SvgIcon>
);

export const ReceiptTextIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2m4 -14h6m-6 4h6m-2 4h2" />
  </SvgIcon>
);

export const TagsIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 8v4.172a2 2 0 0 0 .586 1.414l5.71 5.71a2.41 2.41 0 0 0 3.408 0l3.592 -3.592a2.41 2.41 0 0 0 0 -3.408l-5.71 -5.71a2 2 0 0 0 -1.414 -.586h-4.172a2 2 0 0 0 -2 2" />
    <path d="M18 19l1.592 -1.592a4.82 4.82 0 0 0 0 -6.816l-4.592 -4.592" />
    <path d="M7 10h-.01" />
  </SvgIcon>
);

export const SettingsIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065" />
    <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
  </SvgIcon>
);

export const SettingsFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M14.647 4.081a.724 .724 0 0 0 1.08 .448c2.439 -1.485 5.23 1.305 3.745 3.744a.724 .724 0 0 0 .447 1.08c2.775 .673 2.775 4.62 0 5.294a.724 .724 0 0 0 -.448 1.08c1.485 2.439 -1.305 5.23 -3.744 3.745a.724 .724 0 0 0 -1.08 .447c-.673 2.775 -4.62 2.775 -5.294 0a.724 .724 0 0 0 -1.08 -.448c-2.439 1.485 -5.23 -1.305 -3.745 -3.744a.724 .724 0 0 0 -.447 -1.08c-2.775 -.673 -2.775 -4.62 0 -5.294a.724 .724 0 0 0 .448 -1.08c-1.485 -2.439 1.305 -5.23 3.744 -3.745a.722 .722 0 0 0 1.08 -.447c.673 -2.775 4.62 -2.775 5.294 0zm-2.647 4.919a3 3 0 1 0 0 6a3 3 0 0 0 0 -6" />
  </FilledSvgIcon>
);

export const PlusIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M12 5l0 14" />
    <path d="M5 12l14 0" />
  </SvgIcon>
);

export const BoltFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M13 2l.018 .001l.016 .001l.083 .005l.011 .002h.011l.038 .009l.052 .008l.016 .006l.011 .001l.029 .011l.052 .014l.019 .009l.015 .004l.028 .014l.04 .017l.021 .012l.022 .01l.023 .015l.031 .017l.034 .024l.018 .011l.013 .012l.024 .017l.038 .034l.022 .017l.008 .01l.014 .012l.036 .041l.026 .027l.006 .009c.12 .147 .196 .322 .218 .513l.001 .012l.002 .041l.004 .064v6h5a1 1 0 0 1 .868 1.497l-.06 .091l-8 11c-.568 .783 -1.808 .38 -1.808 -.588v-6h-5a1 1 0 0 1 -.868 -1.497l.06 -.091l8 -11l.01 -.013l.018 -.024l.033 -.038l.018 -.022l.009 -.008l.013 -.014l.04 -.036l.028 -.026l.008 -.006a1 1 0 0 1 .402 -.199l.011 -.001l.027 -.005l.074 -.013l.011 -.001l.041 -.002z" />
  </FilledSvgIcon>
);

export const UploadIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" />
    <path d="M7 9l5 -5l5 5" />
    <path d="M12 4l0 12" />
  </SvgIcon>
);

export const SearchIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" />
    <path d="M21 21l-6 -6" />
  </SvgIcon>
);

export const ArrowRightIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M5 12l14 0" />
    <path d="M13 18l6 -6" />
    <path d="M13 6l6 6" />
  </SvgIcon>
);

export const PencilIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" />
    <path d="M13.5 6.5l4 4" />
  </SvgIcon>
);

export const TrashIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 7l16 0" />
    <path d="M10 11l0 6" />
    <path d="M14 11l0 6" />
    <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
    <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
  </SvgIcon>
);

export const SlidersHorizontalIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M12 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    <path d="M4 6l8 0" />
    <path d="M16 6l4 0" />
    <path d="M6 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    <path d="M4 12l2 0" />
    <path d="M10 12l10 0" />
    <path d="M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    <path d="M4 18l11 0" />
    <path d="M19 18l1 0" />
  </SvgIcon>
);

export const RotateCcwIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3.06 13a9 9 0 1 0 .49 -4.087" />
    <path d="M3 4.001v5h5" />
    <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
  </SvgIcon>
);

export const ChevronLeftIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M15 6l-6 6l6 6" />
  </SvgIcon>
);

export const ChevronRightIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M9 6l6 6l-6 6" />
  </SvgIcon>
);

export const LogOutIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" />
    <path d="M9 12h12l-3 -3" />
    <path d="M18 15l3 -3" />
  </SvgIcon>
);

export const KeyRoundIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0" />
    <path d="M15 9h.01" />
  </SvgIcon>
);

export const FingerprintIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M18.9 7a8 8 0 0 1 1.1 5v1a6 6 0 0 0 .8 3" />
    <path d="M8 11a4 4 0 0 1 8 0v1a10 10 0 0 0 2 6" />
    <path d="M12 11v2a14 14 0 0 0 2.5 8" />
    <path d="M8 15a18 18 0 0 0 1.8 6" />
    <path d="M4.9 19a22 22 0 0 1 -.9 -7v-1a8 8 0 0 1 12 -6.95" />
  </SvgIcon>
);

export const CopyIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" />
    <path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />
  </SvgIcon>
);

export const CheckIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M5 12l5 5l10 -10" />
  </SvgIcon>
);

export const LockIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6" />
    <path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0" />
    <path d="M8 11v-4a4 4 0 1 1 8 0v4" />
  </SvgIcon>
);

export const CircleHelpIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
    <path d="M12 16v.01" />
    <path d="M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483" />
  </SvgIcon>
);

export const HandCoinsIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M9 14c0 1.657 2.686 3 6 3s6 -1.343 6 -3s-2.686 -3 -6 -3s-6 1.343 -6 3" />
    <path d="M9 14v4c0 1.656 2.686 3 6 3s6 -1.344 6 -3v-4" />
    <path d="M3 6c0 1.072 1.144 2.062 3 2.598s4.144 .536 6 0c1.856 -.536 3 -1.526 3 -2.598c0 -1.072 -1.144 -2.062 -3 -2.598s-4.144 -.536 -6 0c-1.856 .536 -3 1.526 -3 2.598" />
    <path d="M3 6v10c0 .888 .772 1.45 2 2" />
    <path d="M3 11c0 .888 .772 1.45 2 2" />
  </SvgIcon>
);

export const MenuIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 6l16 0" />
    <path d="M4 12l16 0" />
    <path d="M4 18l16 0" />
  </SvgIcon>
);

export const XIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M18 6l-12 12" />
    <path d="M6 6l12 12" />
  </SvgIcon>
);

export const ChevronDownIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M6 9l6 6l6 -6" />
  </SvgIcon>
);

export const ChevronsDownIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M7 7l5 5l5 -5" />
    <path d="M7 13l5 5l5 -5" />
  </SvgIcon>
);

export const ChevronsUpIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M7 11l5 -5l5 5" />
    <path d="M7 17l5 -5l5 5" />
  </SvgIcon>
);

export const CalendarIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12" />
    <path d="M16 3v4" />
    <path d="M8 3v4" />
    <path d="M4 11h16" />
  </SvgIcon>
);

export const CalendarFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M16 2a1 1 0 0 1 .993 .883l.007 .117v1h1a3 3 0 0 1 2.995 2.824l.005 .176v12a3 3 0 0 1 -2.824 2.995l-.176 .005h-12a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-12a3 3 0 0 1 2.824 -2.995l.176 -.005h1v-1a1 1 0 0 1 1.993 -.117l.007 .117v1h6v-1a1 1 0 0 1 1 -1zm3 7h-14v9.625c0 .705 .386 1.286 .883 1.366l.117 .009h12c.513 0 .936 -.53 .993 -1.215l.007 -.16v-9.625z" />
  </FilledSvgIcon>
);

export const ChartBarIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6" />
    <path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10" />
    <path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14" />
  </SvgIcon>
);

// Tabler has no filled chart-bar, so this fills the outline bars.
export const ChartBarFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6" />
    <path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10" />
    <path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14" />
  </FilledSvgIcon>
);

export const TargetIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" />
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
  </SvgIcon>
);

export const TargetFilledIcon = (props: IconProps) => (
  <FilledSvgIcon class={props.class}>
    <path d="M2 12c0 -2.65 1.05 -5.2 2.93 -7.07c1.87 -1.88 4.42 -2.93 7.07 -2.93c2.65 0 5.2 1.05 7.07 2.93c1.88 1.87 2.93 4.42 2.93 7.07c0 2.65 -1.05 5.2 -2.93 7.07c-1.87 1.88 -4.42 2.93 -7.07 2.93c-2.65 0 -5.2 -1.05 -7.07 -2.93c-1.88 -1.87 -2.93 -4.42 -2.93 -7.07zm4 0c0 1.59 .63 3.12 1.76 4.24c1.12 1.13 2.65 1.76 4.24 1.76c1.59 0 3.12 -.63 4.24 -1.76c1.13 -1.12 1.76 -2.65 1.76 -4.24c0 -1.59 -.63 -3.12 -1.76 -4.24c-1.12 -1.13 -2.65 -1.76 -4.24 -1.76c-1.59 0 -3.12 .63 -4.24 1.76c-1.13 1.12 -1.76 2.65 -1.76 4.24zm3 0c0 -.8 .32 -1.56 .88 -2.12c.56 -.56 1.32 -.88 2.12 -.88c.8 0 1.56 .32 2.12 .88c.56 .56 .88 1.32 .88 2.12c0 .8 -.32 1.56 -.88 2.12c-.56 .56 -1.32 .88 -2.12 .88c-.8 0 -1.56 -.32 -2.12 -.88c-.56 -.56 -.88 -1.32 -.88 -2.12z" />
  </FilledSvgIcon>
);

export const CornerDownRightIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M6 6v6a3 3 0 0 0 3 3h10l-4 -4m0 8l4 -4" />
  </SvgIcon>
);

export const MoreHorizontalIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
  </SvgIcon>
);

export const ArrowUpRightIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M17 7l-10 10" />
    <path d="M8 7l9 0l0 9" />
  </SvgIcon>
);

export const ArrowDownLeftIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M17 7l-10 10" />
    <path d="M16 17l-9 0l0 -9" />
  </SvgIcon>
);

export const CheckCircleIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
    <path d="M9 12l2 2l4 -4" />
  </SvgIcon>
);

export const AlertCircleIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
    <path d="M12 8v4" />
    <path d="M12 16h.01" />
  </SvgIcon>
);

export const UserIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" />
    <path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" />
  </SvgIcon>
);

export const ShieldIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3" />
  </SvgIcon>
);

export const PauseIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12" />
    <path d="M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12" />
  </SvgIcon>
);

export const PlayIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M7 4v16l13 -8l-13 -8" />
  </SvgIcon>
);

export const EyeIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
    <path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />
  </SvgIcon>
);

export const EyeOffIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M10.585 10.587a2 2 0 0 0 2.829 2.828" />
    <path d="M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87" />
    <path d="M3 3l18 18" />
  </SvgIcon>
);

export const GripVerticalIcon = (props: IconProps) => (
  <SvgIcon class={props.class}>
    <path d="M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    <path d="M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
  </SvgIcon>
);

// Tabler has no contactless mark, so this is its wifi icon turned on its side.
