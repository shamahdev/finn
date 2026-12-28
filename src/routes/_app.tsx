import { Link, Outlet, createFileRoute, redirect, useRouterState } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Show, createSignal } from 'solid-js';

import {
  ActionSheetsProvider,
  useActionSheets,
} from '../presentation/actions/action-sheets-context';
import { FinnWordmark } from '../presentation/components/brand-mark';
import { CommandPalette } from '../presentation/components/command-palette';
import { getCachedSessionUser } from '../presentation/components/invalidate-data';
import {
  ArrowLeftRightIcon,
  ArrowLeftRightBoldIcon,
  CalendarIcon,
  CalendarFilledIcon,
  ChartBarIcon,
  ChartBarFilledIcon,
  HomeIcon,
  HomeFilledIcon,
  PlusIcon,
  SettingsIcon,
  SettingsFilledIcon,
  TargetIcon,
  TargetFilledIcon,
} from '../presentation/components/icons';
import { PrivacyProvider } from '../presentation/components/privacy-context';
import { AppToastRegion } from '../presentation/components/ui-primitives';

export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    const user = await getCachedSessionUser();
    if (!user) {
      throw redirect({ to: '/sign-in' });
    }
    if (!user.emailVerified) {
      throw redirect({ to: '/verify', search: { email: user.email, mode: 'verify' } });
    }
    return { user };
  },
  component: AppLayout,
});

type NavIconComponent = typeof HomeIcon;

// Both icons render and CSS picks one from the link's active state, so the server
// and client markup match. The parent link needs the `group/nav` class.
function NavIcon(props: { icon: NavIconComponent; activeIcon: NavIconComponent; class: string }) {
  return (
    <>
      <props.icon class={`${props.class} shrink-0 group-data-[status=active]/nav:hidden`} />
      <props.activeIcon
        class={`${props.class} hidden shrink-0 group-data-[status=active]/nav:block`}
      />
    </>
  );
}

function TopBar() {
  const title = useRouterState({
    select: (state) => state.matches.at(-1)?.staticData.title,
  });
  const iconClass =
    'group/nav inline-flex size-10 shrink-0 select-none items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) [-webkit-touch-callout:none] transition-[transform,background-color,color] duration-150 ease-(--ease-out) hover:bg-(--ui-muted) hover:text-(--ui-foreground) active:scale-97 motion-reduce:transition-colors motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)';

  return (
    <header class="sticky top-0 z-30 border-b border-(--ui-border)/60 bg-(--ui-background)/95 ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:px-6 lg:px-8">
      <div class="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 sm:gap-3">
        <div class="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            aria-label="Finn home"
            class="inline-flex shrink-0 items-center rounded-sm text-(--ui-foreground) transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ui-ring-border)"
          >
            <FinnWordmark class="h-3.5 w-auto shrink-0" />
          </Link>
          <Show when={title()}>
            <span aria-hidden="true" class="h-4 w-px shrink-0 bg-(--ui-border)" />
            <h1 class="truncate text-base font-semibold tracking-tight">{title()}</h1>
          </Show>
        </div>
        <div class="-me-2.5 flex shrink-0 items-center sm:gap-1">
          <Link
            to="/stats"
            aria-label="Stats"
            title="Stats"
            class={`${iconClass} data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)`}
          >
            <NavIcon icon={ChartBarIcon} activeIcon={ChartBarFilledIcon} class="size-5" />
          </Link>
          <Link
            to="/settings"
            search={{ tab: undefined }}
            aria-label="Settings"
            title="Settings"
            class={`${iconClass} data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)`}
          >
            <NavIcon icon={SettingsIcon} activeIcon={SettingsFilledIcon} class="size-5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function FloatingBottomBar() {
  const actions = useActionSheets();

  const recordTransaction = () => {
    actions.openTransaction({ kind: 'expense' });
  };

  const desktopItemClass =
    'group/nav inline-flex h-9 select-none items-center gap-2 rounded-full px-3.5 text-sm font-medium text-(--ui-muted-foreground) no-underline [-webkit-touch-callout:none] transition-[transform,background-color,color] duration-150 ease-(--ease-out) hover:bg-(--ui-muted)/70 hover:text-(--ui-foreground) active:scale-97 motion-reduce:transition-colors motion-reduce:active:scale-100 data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

  const mobileItemClass =
    'group/nav flex h-11 min-w-0 select-none flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full px-1 text-[10px] leading-tight font-medium text-(--ui-muted-foreground) no-underline [-webkit-touch-callout:none] transition-[transform,background-color,color] duration-150 ease-(--ease-out) hover:text-(--ui-foreground) active:scale-97 motion-reduce:transition-colors motion-reduce:active:scale-100 data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

  return (
    <nav
      aria-label="Main navigation"
      class="pointer-events-none fixed inset-x-0 bottom-[max(0.875rem,env(safe-area-inset-bottom,0px))] z-40 ps-[max(0.75rem,env(safe-area-inset-left,0px))] pe-[max(0.75rem,env(safe-area-inset-right,0px))]"
    >
      <div class="pointer-events-auto mx-auto hidden w-fit max-w-full items-center gap-1 rounded-full border border-(--ui-border) bg-(--ui-surface)/95 p-1.5 shadow-(--finn-shadow-float) backdrop-blur-md md:flex">
        <Link to="/" activeOptions={{ exact: true }} class={desktopItemClass}>
          <NavIcon icon={HomeIcon} activeIcon={HomeFilledIcon} class="size-4" />
          <span>Home</span>
        </Link>
        <Link to="/transactions" search={{}} class={desktopItemClass}>
          <NavIcon icon={ArrowLeftRightIcon} activeIcon={ArrowLeftRightBoldIcon} class="size-4" />
          <span>Transactions</span>
        </Link>

        <Button
          data-variant="solid"
          aria-label="Record transaction"
          title="Record transaction"
          class="mx-1.5 flex size-10 shrink-0 items-center justify-center rounded-full p-0 shadow-xs"
          onClick={recordTransaction}
        >
          <PlusIcon class="size-5 shrink-0" />
        </Button>

        <Link to="/budgets" search={{}} class={desktopItemClass}>
          <NavIcon icon={TargetIcon} activeIcon={TargetFilledIcon} class="size-4" />
          <span>Budgets</span>
        </Link>
        <Link to="/bills" search={{}} class={desktopItemClass}>
          <NavIcon icon={CalendarIcon} activeIcon={CalendarFilledIcon} class="size-4" />
          <span>Bills</span>
        </Link>
      </div>

      <div class="pointer-events-auto mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface)/95 p-1.5 shadow-(--finn-shadow-float) backdrop-blur-md md:hidden">
        <Link to="/" activeOptions={{ exact: true }} class={mobileItemClass}>
          <NavIcon icon={HomeIcon} activeIcon={HomeFilledIcon} class="size-4" />
          <span class="max-w-full truncate">Home</span>
        </Link>
        <Link to="/transactions" search={{}} class={mobileItemClass}>
          <NavIcon icon={ArrowLeftRightIcon} activeIcon={ArrowLeftRightBoldIcon} class="size-4" />
          <span class="max-w-full truncate">Transactions</span>
        </Link>

        <Button
          data-variant="solid"
          aria-label="Record transaction"
          class="mx-0.5 flex size-11 shrink-0 items-center justify-center rounded-full p-0 shadow-xs"
          onClick={recordTransaction}
        >
          <PlusIcon class="size-5" />
        </Button>

        <Link to="/budgets" search={{}} class={mobileItemClass}>
          <NavIcon icon={TargetIcon} activeIcon={TargetFilledIcon} class="size-4" />
          <span class="max-w-full truncate">Budgets</span>
        </Link>
        <Link to="/bills" search={{}} class={mobileItemClass}>
          <NavIcon icon={CalendarIcon} activeIcon={CalendarFilledIcon} class="size-4" />
          <span class="max-w-full truncate">Bills</span>
        </Link>
      </div>
    </nav>
  );
}

function AppLayout() {
  const [commandOpen, setCommandOpen] = createSignal(false);
  const isLoading = useRouterState({ select: (state) => state.isLoading });

  return (
    <PrivacyProvider>
      <ActionSheetsProvider>
        <div class="flex min-h-dvh flex-col bg-(--ui-background) text-(--ui-foreground)">
          <a
            href="#main-content"
            class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-(--ui-primary) focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-(--ui-primary-foreground) focus:shadow-md focus:outline-2 focus:outline-offset-2 focus:outline-(--ui-ring-border)"
          >
            Skip to main content
          </a>
          <Show when={isLoading()}>
            <div
              aria-hidden="true"
              class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-(--ui-foreground)"
            />
          </Show>
          <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
          <AppToastRegion />

          <TopBar />

          <main
            id="main-content"
            tabindex={-1}
            class="w-full min-w-0 flex-1 overflow-x-clip ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-4 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] focus:outline-none sm:px-6 md:pt-6 lg:px-8"
          >
            <div class="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4">
              <Outlet />
            </div>
          </main>

          <FloatingBottomBar />
        </div>
      </ActionSheetsProvider>
    </PrivacyProvider>
  );
}
