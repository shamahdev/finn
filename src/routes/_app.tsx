import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useRouterState,
} from '@tanstack/solid-router';
import { Avatar, AvatarFallback } from '@ui-sdk/solid/avatar';
import { Button } from '@ui-sdk/solid/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { Show, createSignal } from 'solid-js';

import { FinnWordmark } from '../presentation/components/brand-mark';
import { CommandPalette } from '../presentation/components/command-palette';
import { FormMessage } from '../presentation/components/form-message';
import { getCachedSessionUser } from '../presentation/components/invalidate-data';
import {
  ArrowLeftRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  HomeIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  TagsIcon,
  TargetIcon,
  UserIcon,
} from '../presentation/components/icons';
import { AppToastRegion } from '../presentation/components/ui-primitives';
import { createHomeViewModel } from '../presentation/home/home.view-model';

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

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : (parts[0]?.[1] ?? '');
  return (first + second).toUpperCase() || '?';
};

function ProfileMenu(props: {
  user: { name: string; email: string };
  pending: boolean;
  onSignOut: () => void;
}) {
  const navigate = useNavigate();

  return (
    <Menu>
      <MenuTrigger
        aria-label="Account menu"
        class="flex h-9 items-center gap-2 rounded-full border border-(--ui-border) bg-(--ui-surface) p-1 text-sm font-medium text-(--ui-foreground) transition-colors hover:bg-(--ui-muted) sm:ps-1 sm:pe-2.5"
      >
        <Avatar class="size-7 shrink-0 rounded-full bg-(--ui-primary) text-xs font-medium text-(--ui-primary-foreground)">
          <AvatarFallback class="bg-(--ui-primary) text-(--ui-primary-foreground)">
            <span aria-hidden="true">{initialsOf(props.user.name)}</span>
          </AvatarFallback>
        </Avatar>
        <span class="hidden max-w-28 truncate sm:inline">{props.user.name}</span>
        <ChevronDownIcon class="hidden size-3.5 text-(--ui-muted-foreground) sm:inline" />
      </MenuTrigger>
      <MenuContent align="end" class="w-56">
        <div class="px-2.5 py-2">
          <p class="truncate text-sm font-medium text-(--ui-foreground)">{props.user.name}</p>
          <p class="truncate text-xs text-(--ui-muted-foreground)">{props.user.email}</p>
        </div>
        <MenuSeparator />
        <MenuItem onSelect={() => void navigate({ to: '/settings', search: { tab: 'profile' } })}>
          <MenuItemIcon>
            <UserIcon />
          </MenuItemIcon>
          Account and preferences
        </MenuItem>
        <MenuItem onSelect={() => void navigate({ to: '/budgets', search: {} })}>
          <MenuItemIcon>
            <TargetIcon />
          </MenuItemIcon>
          Budgets
        </MenuItem>
        <MenuItem
          onSelect={() => void navigate({ to: '/settings', search: { tab: 'categories' } })}
        >
          <MenuItemIcon>
            <TagsIcon />
          </MenuItemIcon>
          Categories
        </MenuItem>
        <MenuItem onSelect={() => void navigate({ to: '/settings', search: { tab: 'security' } })}>
          <MenuItemIcon>
            <ShieldIcon />
          </MenuItemIcon>
          Security and keys
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={props.pending} onSelect={() => props.onSignOut()}>
          <MenuItemIcon>
            <LogOutIcon />
          </MenuItemIcon>
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function FloatingBottomBar() {
  const navigate = useNavigate();

  const recordTransaction = () => {
    void navigate({
      to: '/transactions',
      search: { period: undefined, new: 'expense' },
    });
  };

  const desktopItemClass =
    'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted)/70 hover:text-(--ui-foreground) data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

  const mobileItemClass =
    'flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 text-[11px] font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground) data-[status=active]:bg-(--ui-muted) data-[status=active]:text-(--ui-foreground)';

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
  const context = Route.useRouteContext();
  const vm = createHomeViewModel();
  const [commandOpen, setCommandOpen] = createSignal(false);
  const isLoading = useRouterState({ select: (state) => state.isLoading });

  return (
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

      <header class="sticky top-0 z-30 border-b border-(--ui-border) bg-(--ui-background)/90 backdrop-blur-sm">
        <div class="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
          <Link
            to="/"
            aria-label="Finn"
            class="inline-flex shrink-0 items-center rounded-sm text-(--ui-foreground) transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ui-ring-border)"
          >
            <FinnWordmark class="h-3.5 w-auto shrink-0" />
          </Link>

          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search or jump"
              class="flex size-9 items-center justify-center gap-2 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0 text-sm text-(--ui-muted-foreground) transition-colors hover:border-(--ui-input) hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) sm:w-56 sm:justify-start sm:px-3"
            >
              <SearchIcon class="size-4 shrink-0" />
              <span class="hidden min-w-0 flex-1 truncate text-start sm:inline">Search...</span>
              <kbd
                aria-hidden="true"
                class="hidden rounded border border-(--ui-border) bg-(--ui-background) px-1.5 py-0.5 font-sans text-[11px] font-medium text-(--ui-muted-foreground) sm:inline"
              >
                ⌘K
              </kbd>
            </button>
            <ProfileMenu
              user={context().user}
              pending={vm.pending()}
              onSignOut={() => void vm.signOut()}
            />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabindex={-1}
        class="min-w-0 flex-1 px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] focus:outline-none sm:px-6 md:pt-8 lg:px-8"
      >
        <div class="mx-auto flex max-w-5xl flex-col gap-4">
          <FormMessage error={vm.error()} />
          <Outlet />
        </div>
      </main>

      <FloatingBottomBar />
    </div>
  );
}
