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
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/solid/drawer';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { For, Show, createMemo, createSignal } from 'solid-js';

import { getSessionUser } from '../presentation/auth/auth.functions';
import { FinnLogomark, FinnWordmark } from '../presentation/components/brand-mark';
import { CommandPalette } from '../presentation/components/command-palette';
import { FormMessage } from '../presentation/components/form-message';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CalendarIcon,
  ChevronDownIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  ReceiptTextIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  TagsIcon,
  TargetIcon,
  UserIcon,
  WalletCardsIcon,
  XIcon,
} from '../presentation/components/icons';
import { AppToastRegion } from '../presentation/components/ui-primitives';
import { createHomeViewModel } from '../presentation/home/home.view-model';

export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    const user = await getSessionUser();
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

const navGroups = [
  {
    label: 'Money',
    items: [
      { to: '/', label: 'Home', icon: HomeIcon, exact: true },
      { to: '/transactions', label: 'Transactions', icon: ArrowLeftRightIcon, exact: false },
      { to: '/accounts', label: 'Accounts', icon: WalletCardsIcon, exact: false },
      { to: '/budgets', label: 'Budgets', icon: TargetIcon, exact: false },
    ],
  },
  {
    label: 'Planning',
    items: [
      { to: '/bills', label: 'Bills', icon: CalendarIcon, exact: false },
      { to: '/subscriptions', label: 'Subscriptions', icon: RepeatIcon, exact: false },
      { to: '/salaries', label: 'Salaries', icon: BanknoteIcon, exact: false },
      { to: '/debts', label: 'Debts', icon: ReceiptTextIcon, exact: false },
    ],
  },
] as const;

const allLinks = [
  ...navGroups.flatMap((group) => [...group.items]),
  { to: '/settings', label: 'Settings', icon: SettingsIcon, exact: false },
];

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : (parts[0]?.[1] ?? '');
  return (first + second).toUpperCase() || '?';
};

function QuickRecordMenuItems(props: { onRun: (action: () => Promise<void> | void) => void }) {
  const navigate = useNavigate();

  return (
    <>
      <MenuItem
        onSelect={() =>
          props.onRun(() =>
            navigate({
              to: '/transactions',
              search: { period: undefined, new: 'expense' },
            }),
          )
        }
      >
        <MenuItemIcon>
          <ArrowUpRightIcon />
        </MenuItemIcon>
        Record expense
      </MenuItem>
      <MenuItem
        onSelect={() =>
          props.onRun(() =>
            navigate({
              to: '/transactions',
              search: { period: undefined, new: 'income' },
            }),
          )
        }
      >
        <MenuItemIcon>
          <ArrowDownLeftIcon />
        </MenuItemIcon>
        Record income
      </MenuItem>
      <MenuItem
        onSelect={() =>
          props.onRun(() =>
            navigate({
              to: '/transactions',
              search: { period: undefined, new: 'transfer' },
            }),
          )
        }
      >
        <MenuItemIcon>
          <ArrowLeftRightIcon />
        </MenuItemIcon>
        Transfer
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        onSelect={() => props.onRun(() => navigate({ to: '/accounts', search: { new: '1' } }))}
      >
        <MenuItemIcon>
          <WalletCardsIcon />
        </MenuItemIcon>
        Add account
      </MenuItem>
      <MenuItem
        onSelect={() => props.onRun(() => navigate({ to: '/subscriptions', search: { new: '1' } }))}
      >
        <MenuItemIcon>
          <RepeatIcon />
        </MenuItemIcon>
        Add subscription
      </MenuItem>
      <MenuItem
        onSelect={() => props.onRun(() => navigate({ to: '/salaries', search: { new: '1' } }))}
      >
        <MenuItemIcon>
          <BanknoteIcon />
        </MenuItemIcon>
        Add salary
      </MenuItem>
      <MenuItem
        onSelect={() => props.onRun(() => navigate({ to: '/debts', search: { new: '1' } }))}
      >
        <MenuItemIcon>
          <ReceiptTextIcon />
        </MenuItemIcon>
        Add debt
      </MenuItem>
    </>
  );
}

function ProfileMenu(props: {
  user: { name: string; email: string };
  pending: boolean;
  onSignOut: () => void;
  compact?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <Menu>
      <MenuTrigger
        aria-label={props.compact ? 'Account menu' : undefined}
        class={
          props.compact
            ? 'flex size-9 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-surface) p-0 hover:bg-(--ui-muted)'
            : 'flex h-10 items-center gap-2.5 rounded-full border border-(--ui-border) bg-(--ui-surface) ps-1.5 pe-3 text-sm font-medium text-(--ui-foreground) shadow-2xs hover:bg-(--ui-muted)'
        }
      >
        <Avatar class="size-7 shrink-0 rounded-full bg-(--finn-forest) text-xs font-semibold text-white">
          <AvatarFallback class="bg-(--finn-forest) text-white">
            <span aria-hidden="true">{initialsOf(props.user.name)}</span>
          </AvatarFallback>
        </Avatar>
        <Show when={!props.compact}>
          <span class="max-w-32 truncate">{props.user.name}</span>
          <ChevronDownIcon class="size-3.5 text-(--ui-muted-foreground)" />
        </Show>
      </MenuTrigger>
      <MenuContent align="end" class="w-56">
        <div class="px-2.5 py-2">
          <p class="truncate text-sm font-semibold text-(--ui-foreground)">{props.user.name}</p>
          <p class="truncate text-xs text-(--ui-muted-foreground)">{props.user.email}</p>
        </div>
        <MenuSeparator />
        <MenuItem onSelect={() => void navigate({ to: '/settings', search: { tab: 'profile' } })}>
          <MenuItemIcon>
            <UserIcon />
          </MenuItemIcon>
          Profile and preferences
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

function SidebarContent(props: { error: string; onNavigate?: () => void; showBrand?: boolean }) {
  const navigate = useNavigate();

  const openQuickAction = (action: () => Promise<void> | void) => {
    props.onNavigate?.();
    void action();
  };

  return (
    <div class="flex min-h-0 flex-1 flex-col">
      <Show when={props.showBrand}>
        <div class="flex h-16 items-center px-5">
          <Link
            to="/"
            aria-label="Finn"
            class="inline-flex items-center rounded-sm text-(--finn-forest) transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ui-ring-border)"
          >
            <FinnWordmark class="h-4 w-auto shrink-0" />
          </Link>
        </div>
      </Show>

      <div class={props.showBrand ? 'px-4 pb-3' : 'px-4 pt-4 pb-3'}>
        <div class="flex w-full items-stretch">
          <Button
            data-variant="accent"
            class="h-10 min-w-0 flex-1 justify-center rounded-s-full rounded-e-none px-4"
            onClick={() =>
              openQuickAction(() =>
                navigate({ to: '/transactions', search: { period: undefined, new: 'expense' } }),
              )
            }
          >
            <PlusIcon class="size-4" />
            <span class="truncate">Record</span>
          </Button>
          <Menu>
            <MenuTrigger
              aria-label="More record actions"
              class="flex h-10 shrink-0 items-center justify-center rounded-s-none rounded-e-full border-0 border-s border-s-(--finn-forest)/15 bg-(--finn-accent) px-3 text-(--finn-forest) hover:bg-(--finn-accent-hover)"
            >
              <ChevronDownIcon class="size-4" />
            </MenuTrigger>
            <MenuContent align="end">
              <QuickRecordMenuItems onRun={openQuickAction} />
            </MenuContent>
          </Menu>
        </div>
      </div>

      <nav aria-label="Main" class="flex-1 overflow-y-auto overscroll-contain px-3 py-2">
        <div class="flex flex-col gap-5">
          <For each={navGroups}>
            {(group) => (
              <div class="flex flex-col gap-1">
                <span class="px-3 text-[11px] font-semibold tracking-wider text-(--ui-muted-foreground) uppercase">
                  {group.label}
                </span>
                <ul class="flex flex-col gap-0.5">
                  <For each={group.items}>
                    {(link) => {
                      const Icon = link.icon;
                      return (
                        <li>
                          <Link
                            to={link.to}
                            activeOptions={{ exact: link.exact }}
                            onClick={() => props.onNavigate?.()}
                            class="flex items-center gap-3 rounded-full px-3 py-2 text-sm font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) data-[status=active]:bg-(--finn-accent-soft) data-[status=active]:font-semibold data-[status=active]:text-(--finn-forest)"
                          >
                            <Icon class="size-4 shrink-0" />
                            <span>{link.label}</span>
                          </Link>
                        </li>
                      );
                    }}
                  </For>
                </ul>
              </div>
            )}
          </For>
        </div>
      </nav>

      <div class="flex flex-col gap-2 border-t border-(--ui-border) p-3">
        <FormMessage error={props.error} />
        <Link
          to="/settings"
          search={{ tab: undefined }}
          onClick={() => props.onNavigate?.()}
          class="flex items-center gap-3 rounded-full px-3 py-2 text-sm font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) data-[status=active]:bg-(--finn-accent-soft) data-[status=active]:font-semibold data-[status=active]:text-(--finn-forest)"
        >
          <SettingsIcon class="size-4 shrink-0" />
          <span>Settings</span>
        </Link>
      </div>
    </div>
  );
}

const runQuickAction = (action: () => Promise<void> | void) => {
  void action();
};

function MobileBottomNav() {
  const itemClass =
    'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground) data-[status=active]:font-semibold data-[status=active]:text-(--finn-forest)';

  return (
    <nav
      aria-label="Bottom navigation"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-(--ui-border) bg-(--ui-surface)/95 px-2 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:hidden"
    >
      <div class="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
        <Link to="/" activeOptions={{ exact: true }} class={itemClass}>
          <HomeIcon class="size-4.5" />
          <span>Home</span>
        </Link>
        <Link to="/transactions" search={{}} class={itemClass}>
          <ArrowLeftRightIcon class="size-4.5" />
          <span>Transactions</span>
        </Link>
        <div class="flex justify-center">
          <Menu>
            <MenuTrigger
              aria-label="Quick record"
              class="flex size-11 items-center justify-center rounded-full border-0 bg-(--finn-accent) p-0 text-(--finn-forest) shadow-sm hover:bg-(--finn-accent-hover)"
            >
              <PlusIcon class="size-5" />
            </MenuTrigger>
            <MenuContent side="top" align="center" sideOffset={10}>
              <QuickRecordMenuItems onRun={runQuickAction} />
            </MenuContent>
          </Menu>
        </div>
        <Link to="/accounts" search={{}} class={itemClass}>
          <WalletCardsIcon class="size-4.5" />
          <span>Accounts</span>
        </Link>
        <Link to="/budgets" search={{}} class={itemClass}>
          <TargetIcon class="size-4.5" />
          <span>Budgets</span>
        </Link>
      </div>
    </nav>
  );
}

function AppLayout() {
  const context = Route.useRouteContext();
  const vm = createHomeViewModel();
  const [drawerOpen, setDrawerOpen] = createSignal(false);
  const [commandOpen, setCommandOpen] = createSignal(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isLoading = useRouterState({ select: (state) => state.isLoading });
  const currentTitle = createMemo(
    () => allLinks.find((item) => item.to === pathname())?.label ?? 'Home',
  );

  return (
    <div class="min-h-dvh bg-(--ui-background) text-(--ui-foreground) md:flex">
      <Show when={isLoading()}>
        <div
          aria-hidden="true"
          class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-(--finn-accent)"
        />
      </Show>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <AppToastRegion />

      <aside
        aria-label="Sidebar"
        class="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-e md:border-(--ui-border) md:bg-(--ui-sidebar)"
      >
        <SidebarContent error={vm.error()} showBrand />
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="sticky top-0 z-30 border-b border-(--ui-border) bg-(--ui-background)/90 backdrop-blur-sm">
          <div class="flex h-14 items-center justify-between gap-3 ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[env(safe-area-inset-top,0px)] md:hidden">
            <div class="flex min-w-0 items-center gap-2.5">
              <Drawer side="left" preventEdgeSwipe open={drawerOpen()} onOpenChange={setDrawerOpen}>
                <DrawerTrigger
                  aria-label="Open navigation"
                  class="flex size-9 items-center justify-center rounded-full border border-(--ui-border) bg-(--ui-surface) p-0"
                >
                  <MenuIcon class="size-4" />
                </DrawerTrigger>
                <DrawerBackdrop />
                <DrawerContent class="flex h-full w-72 flex-col gap-0 bg-(--ui-sidebar) p-0">
                  <div class="flex h-14 items-center justify-between border-b border-(--ui-border) px-4">
                    <DrawerTitle class="flex items-center">
                      <Link
                        to="/"
                        aria-label="Finn"
                        onClick={() => setDrawerOpen(false)}
                        class="inline-flex items-center text-(--finn-forest) transition-opacity hover:opacity-80"
                      >
                        <FinnWordmark class="h-3.5 w-auto shrink-0" />
                      </Link>
                      <span class="sr-only">Finn</span>
                    </DrawerTitle>
                    <DrawerClose
                      aria-label="Close navigation"
                      class="flex size-8 items-center justify-center rounded-full border-0 bg-transparent text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                    >
                      <XIcon class="size-4" />
                    </DrawerClose>
                  </div>
                  <SidebarContent error={vm.error()} onNavigate={() => setDrawerOpen(false)} />
                </DrawerContent>
              </Drawer>
              <Link
                to="/"
                aria-label="Finn"
                class="inline-flex shrink-0 items-center text-(--finn-forest) transition-opacity hover:opacity-80"
              >
                <FinnLogomark class="h-3.5 w-auto shrink-0" />
              </Link>
              <span aria-hidden="true" class="h-3.5 w-px shrink-0 bg-(--ui-border)" />
              <span class="truncate text-sm font-semibold">{currentTitle()}</span>
            </div>
            <div class="flex items-center gap-2">
              <Button
                data-variant="ghost"
                aria-label="Open command menu"
                class="size-9 rounded-full p-0"
                onClick={() => setCommandOpen(true)}
              >
                <SearchIcon class="size-4" />
              </Button>
              <ProfileMenu
                user={context().user}
                pending={vm.pending()}
                onSignOut={() => void vm.signOut()}
                compact
              />
            </div>
          </div>

          <div class="mx-auto hidden h-16 max-w-5xl items-center justify-between gap-4 px-6 md:flex lg:px-8">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              class="flex h-10 w-full max-w-sm items-center gap-2.5 rounded-full border border-(--ui-border) bg-(--ui-surface) px-4 text-sm text-(--ui-muted-foreground) shadow-2xs transition-colors hover:border-(--ui-input) hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
            >
              <SearchIcon class="size-4 shrink-0" />
              <span class="min-w-0 flex-1 truncate text-start">Search or jump to...</span>
              <kbd
                aria-hidden="true"
                class="rounded-md border border-(--ui-border) bg-(--ui-background) px-1.5 py-0.5 font-sans text-[11px] font-medium text-(--ui-muted-foreground)"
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
        </header>

        <main class="min-w-0 flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 md:pt-8 md:pb-12 lg:px-8">
          <div class="mx-auto max-w-5xl">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
