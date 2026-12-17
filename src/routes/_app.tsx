import { Link, Outlet, createFileRoute, redirect, useRouterState } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Show, createSignal } from 'solid-js';

import {
  ActionSheetsProvider,
  useActionSheets,
} from '../presentation/actions/action-sheets-context';
import { CommandPalette } from '../presentation/components/command-palette';
import { getCachedSessionUser } from '../presentation/components/invalidate-data';
import {
  ArrowLeftRightIcon,
  CalendarIcon,
  EyeIcon,
  EyeOffIcon,
  HomeIcon,
  PlusIcon,
  SearchIcon,
  TargetIcon,
  UserIcon,
} from '../presentation/components/icons';
import { PrivacyProvider, usePrivacy } from '../presentation/components/privacy-context';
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

function FloatingBottomBar(props: { onOpenCommand: () => void }) {
  const actions = useActionSheets();
  const privacy = usePrivacy();

  const recordTransaction = () => {
    actions.openTransaction({ kind: 'expense' });
  };

  const desktopItemClass =
    'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted)/70 hover:text-(--ui-foreground) data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

  const mobileItemClass =
    'flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground) data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

  return (
    <nav
      aria-label="Main navigation"
      class="pointer-events-none fixed inset-x-0 bottom-[max(0.875rem,env(safe-area-inset-bottom,0px))] z-40 px-3"
    >
      <div class="pointer-events-auto mx-auto hidden w-fit max-w-full items-center gap-1 rounded-full border border-(--ui-border) bg-(--ui-surface)/95 p-1.5 shadow-lg backdrop-blur-md md:flex">
        <Link to="/" activeOptions={{ exact: true }} class={desktopItemClass}>
          <HomeIcon class="size-4 shrink-0" />
          <span>Home</span>
        </Link>
        <Link to="/transactions" search={{}} class={desktopItemClass}>
          <ArrowLeftRightIcon class="size-4 shrink-0" />
          <span>Transactions</span>
        </Link>
        <Link to="/budgets" search={{}} class={desktopItemClass}>
          <TargetIcon class="size-4 shrink-0" />
          <span>Budgets</span>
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

        <Link to="/bills" search={{}} class={desktopItemClass}>
          <CalendarIcon class="size-4 shrink-0" />
          <span>Bills</span>
        </Link>
        <Link to="/settings" search={{ tab: undefined }} class={desktopItemClass}>
          <UserIcon class="size-4 shrink-0" />
          <span>Account</span>
        </Link>

        <div aria-hidden="true" class="mx-1 h-5 w-px bg-(--ui-border)" />

        <button
          type="button"
          onClick={() => privacy.toggleHideNumbers()}
          aria-label={privacy.hideNumbers() ? 'Show numbers' : 'Hide numbers'}
          aria-pressed={privacy.hideNumbers() ? 'true' : 'false'}
          title={privacy.hideNumbers() ? 'Show all numbers' : 'Hide all numbers'}
          class="inline-flex size-9 items-center justify-center rounded-full text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted)/70 hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) aria-pressed:bg-(--ui-muted) aria-pressed:text-(--ui-foreground)"
        >
          <Show when={privacy.hideNumbers()} fallback={<EyeIcon class="size-4 shrink-0" />}>
            <EyeOffIcon class="size-4 shrink-0" />
          </Show>
        </button>

        <button
          type="button"
          onClick={() => props.onOpenCommand()}
          aria-label="Search or jump"
          title="Search or jump (⌘K)"
          class="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-(--ui-muted-foreground) transition-colors hover:bg-(--ui-muted)/70 hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
        >
          <SearchIcon class="size-4 shrink-0" />
          <kbd
            aria-hidden="true"
            class="rounded border border-(--ui-border) bg-(--ui-background) px-1.5 py-0.5 font-sans text-[10px] font-medium"
          >
            ⌘K
          </kbd>
        </button>
      </div>

      <div class="pointer-events-auto mx-auto grid w-full max-w-md grid-cols-[1fr_1fr_auto_1fr_1fr] items-center gap-1 rounded-full border border-(--ui-border) bg-(--ui-surface)/95 p-1.5 shadow-lg backdrop-blur-md md:hidden">
        <Link to="/" activeOptions={{ exact: true }} class={mobileItemClass}>
          <HomeIcon class="size-4 shrink-0" />
          <span class="truncate">Home</span>
        </Link>
        <Link to="/transactions" search={{}} class={mobileItemClass}>
          <ArrowLeftRightIcon class="size-4 shrink-0" />
          <span class="truncate">Transactions</span>
        </Link>

        <Button
          data-variant="solid"
          aria-label="Record transaction"
          class="mx-0.5 flex size-11 shrink-0 items-center justify-center rounded-full p-0 shadow-xs"
          onClick={recordTransaction}
        >
          <PlusIcon class="size-5" />
        </Button>

        <Link to="/bills" search={{}} class={mobileItemClass}>
          <CalendarIcon class="size-4 shrink-0" />
          <span class="truncate">Bills</span>
        </Link>
        <Link to="/settings" search={{ tab: undefined }} class={mobileItemClass}>
          <UserIcon class="size-4 shrink-0" />
          <span class="truncate">Account</span>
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
          <MobilePrivacyButton />

          <main
            id="main-content"
            tabindex={-1}
            class="min-w-0 flex-1 px-4 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] focus:outline-none sm:px-6 md:pt-[calc(2rem+env(safe-area-inset-top,0px))] lg:px-8"
          >
            <div class="mx-auto flex max-w-5xl flex-col gap-4">
              <Outlet />
            </div>
          </main>

          <FloatingBottomBar onOpenCommand={() => setCommandOpen(true)} />
        </div>
      </ActionSheetsProvider>
    </PrivacyProvider>
  );
}

function MobilePrivacyButton() {
  const privacy = usePrivacy();
  return (
    <button
      type="button"
      onClick={() => privacy.toggleHideNumbers()}
      aria-label={privacy.hideNumbers() ? 'Show numbers' : 'Hide numbers'}
      aria-pressed={privacy.hideNumbers() ? 'true' : 'false'}
      title={privacy.hideNumbers() ? 'Show all numbers' : 'Hide all numbers'}
      class="fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] right-3 z-40 inline-flex size-9 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-surface)/95 text-(--ui-muted-foreground) shadow-sm backdrop-blur-md transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) aria-pressed:bg-(--ui-foreground) aria-pressed:text-(--ui-background) md:hidden"
    >
      <Show when={privacy.hideNumbers()} fallback={<EyeIcon class="size-4 shrink-0" />}>
        <EyeOffIcon class="size-4 shrink-0" />
      </Show>
    </button>
  );
}
