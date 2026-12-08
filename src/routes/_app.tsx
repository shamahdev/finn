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
import { Separator } from '@ui-sdk/solid/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/solid/tooltip';
import { For, Show, createMemo, createSignal } from 'solid-js';

import { getSessionUser } from '../presentation/auth/auth.functions';
import { FinnLogomark, FinnWordmark } from '../presentation/components/brand-mark';
import { CommandPalette } from '../presentation/components/command-palette';
import { FormMessage } from '../presentation/components/form-message';
import {
  ArrowLeftRightIcon,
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
  TargetIcon,
  WalletCardsIcon,
  XIcon,
} from '../presentation/components/icons';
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
  [
    { to: '/', label: 'Dashboard', icon: HomeIcon },
    { to: '/transactions', label: 'Transactions', icon: ArrowLeftRightIcon },
    { to: '/budgets', label: 'Budgets', icon: TargetIcon },
    { to: '/accounts', label: 'Accounts', icon: WalletCardsIcon },
  ],
  [
    { to: '/bills', label: 'Bills', icon: CalendarIcon },
    { to: '/subscriptions', label: 'Subscriptions', icon: RepeatIcon },
    { to: '/salaries', label: 'Salaries', icon: BanknoteIcon },
    { to: '/debts', label: 'Debts', icon: ReceiptTextIcon },
  ],
  [{ to: '/settings', label: 'Settings', icon: SettingsIcon }],
] as const;

const allLinks = navGroups.flat();

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : (parts[0]?.[1] ?? '');
  return (first + second).toUpperCase() || '?';
};

function SidebarContent(props: {
  user: { name: string; email: string };
  pending: boolean;
  error: string;
  onSignOut: () => void;
  onOpenCommand: () => void;
  onNavigate?: () => void;
  showBrand?: boolean;
}) {
  const navigate = useNavigate();

  const openQuickAction = (action: () => Promise<void> | void) => {
    props.onNavigate?.();
    void action();
  };

  return (
    <div class="flex min-h-0 flex-1 flex-col">
      <Show when={props.showBrand}>
        <div class="px-3 pt-5 pb-1">
          <Link
            to="/"
            aria-label="Finn"
            class="inline-flex items-center rounded-sm text-(--ui-foreground) transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ui-ring-border)"
          >
            <FinnWordmark class="h-3.5 w-auto shrink-0" />
          </Link>
        </div>
      </Show>
      <div
        class={
          props.showBrand
            ? 'flex flex-col gap-2 px-3 pt-3 pb-1'
            : 'flex flex-col gap-2 px-3 pt-4 pb-1'
        }
      >
        <button
          type="button"
          onClick={() => {
            props.onNavigate?.();
            props.onOpenCommand();
          }}
          class="flex h-8 w-full items-center gap-2 rounded-md border border-(--ui-border) bg-(--ui-surface) px-2.5 text-xs text-(--ui-muted-foreground) shadow-2xs transition-colors hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
        >
          <SearchIcon class="size-3.5 shrink-0" />
          <span class="min-w-0 flex-1 truncate text-start">Search or jump...</span>
          <kbd
            aria-hidden="true"
            class="hidden rounded border border-(--ui-border) bg-(--ui-background) px-1 py-0.5 font-sans text-[10px] font-medium text-(--ui-muted-foreground) sm:inline-block"
          >
            ⌘K
          </kbd>
        </button>
        <div class="flex w-full items-stretch">
          <Button
            data-variant="solid"
            class="min-w-0 flex-1 justify-center rounded-e-none border-e-0"
            onClick={() =>
              openQuickAction(() =>
                navigate({ to: '/transactions', search: { period: undefined, new: 'expense' } }),
              )
            }
          >
            <PlusIcon />
            <span class="truncate">Record transaction</span>
          </Button>
          <Menu>
            <MenuTrigger
              data-variant="solid"
              aria-label="More actions"
              class="shrink-0 rounded-s-none border-s border-s-(--ui-primary-foreground)/20 px-2.5"
            >
              <ChevronDownIcon />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                onSelect={() =>
                  openQuickAction(() =>
                    navigate({
                      to: '/transactions',
                      search: { period: undefined, new: 'expense' },
                    }),
                  )
                }
              >
                <MenuItemIcon>
                  <PlusIcon />
                </MenuItemIcon>
                Record expense
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  openQuickAction(() =>
                    navigate({
                      to: '/transactions',
                      search: { period: undefined, new: 'income' },
                    }),
                  )
                }
              >
                <MenuItemIcon>
                  <PlusIcon />
                </MenuItemIcon>
                Record income
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  openQuickAction(() =>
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
                onSelect={() =>
                  openQuickAction(() => navigate({ to: '/accounts', search: { new: '1' } }))
                }
              >
                <MenuItemIcon>
                  <WalletCardsIcon />
                </MenuItemIcon>
                Add account
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  openQuickAction(() => navigate({ to: '/subscriptions', search: { new: '1' } }))
                }
              >
                <MenuItemIcon>
                  <RepeatIcon />
                </MenuItemIcon>
                Add subscription
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  openQuickAction(() => navigate({ to: '/salaries', search: { new: '1' } }))
                }
              >
                <MenuItemIcon>
                  <BanknoteIcon />
                </MenuItemIcon>
                Add salary
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  openQuickAction(() => navigate({ to: '/debts', search: { new: '1' } }))
                }
              >
                <MenuItemIcon>
                  <ReceiptTextIcon />
                </MenuItemIcon>
                Add debt
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>

      <nav aria-label="Main" class="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        <For each={navGroups}>
          {(group, index) => (
            <>
              <Show when={index() > 0}>
                <Separator class="my-3" />
              </Show>
              <ul class="flex flex-col gap-0.5">
                <For each={group}>
                  {(link) => {
                    const Icon = link.icon;
                    return (
                      <li>
                        <Link
                          to={link.to}
                          activeOptions={{ exact: true }}
                          onClick={() => props.onNavigate?.()}
                          class="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-(--ui-muted-foreground) no-underline transition-colors hover:bg-(--ui-muted) hover:text-(--ui-foreground) data-[status=active]:bg-(--ui-surface) data-[status=active]:font-medium data-[status=active]:text-(--ui-foreground) data-[status=active]:shadow-2xs data-[status=active]:ring-1 data-[status=active]:ring-(--ui-border)"
                        >
                          <Icon class="size-4 shrink-0" />
                          <span>{link.label}</span>
                        </Link>
                      </li>
                    );
                  }}
                </For>
              </ul>
            </>
          )}
        </For>
      </nav>

      <div class="flex flex-col gap-2 border-t border-(--ui-border) p-3">
        <FormMessage error={props.error} />
        <div class="flex items-center gap-2.5">
          <Avatar class="size-8 shrink-0 rounded-full">
            <AvatarFallback>
              <span aria-hidden="true">{initialsOf(props.user.name)}</span>
            </AvatarFallback>
          </Avatar>
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-medium">{props.user.name}</span>
            <span class="truncate text-xs text-(--ui-muted-foreground)">{props.user.email}</span>
          </div>
          <Tooltip>
            <TooltipTrigger
              aria-label="Sign out"
              disabled={props.pending}
              onClick={() => props.onSignOut()}
              class="border-0 bg-transparent text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
            >
              <LogOutIcon />
            </TooltipTrigger>
            <TooltipContent>Sign out</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

function MobileBottomNav() {
  const navigate = useNavigate();

  const itemClass =
    'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-medium text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground) data-[status=active]:text-(--ui-foreground)';

  return (
    <nav
      aria-label="Bottom navigation"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-(--ui-border) bg-(--ui-surface)/95 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom,0px))] backdrop-blur-xs md:hidden"
    >
      <div class="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
        <Link to="/" activeOptions={{ exact: true }} class={itemClass}>
          <HomeIcon class="size-4.5" />
          <span>Home</span>
        </Link>
        <Link to="/transactions" class={itemClass}>
          <ArrowLeftRightIcon class="size-4.5" />
          <span>Activity</span>
        </Link>
        <div class="flex justify-center">
          <Menu>
            <MenuTrigger
              data-variant="solid"
              aria-label="Quick record"
              class="flex size-10 items-center justify-center rounded-full p-0 shadow-xs"
            >
              <PlusIcon class="size-5" />
            </MenuTrigger>
            <MenuContent side="top" align="center" sideOffset={10}>
              <MenuItem
                onSelect={() =>
                  void navigate({
                    to: '/transactions',
                    search: { period: undefined, new: 'expense' },
                  })
                }
              >
                <MenuItemIcon>
                  <PlusIcon />
                </MenuItemIcon>
                Record expense
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  void navigate({
                    to: '/transactions',
                    search: { period: undefined, new: 'income' },
                  })
                }
              >
                <MenuItemIcon>
                  <PlusIcon />
                </MenuItemIcon>
                Record income
              </MenuItem>
              <MenuItem
                onSelect={() =>
                  void navigate({
                    to: '/transactions',
                    search: { period: undefined, new: 'transfer' },
                  })
                }
              >
                <MenuItemIcon>
                  <ArrowLeftRightIcon />
                </MenuItemIcon>
                Transfer
              </MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={() => void navigate({ to: '/accounts', search: { new: '1' } })}>
                <MenuItemIcon>
                  <WalletCardsIcon />
                </MenuItemIcon>
                Add account
              </MenuItem>
              <MenuItem
                onSelect={() => void navigate({ to: '/subscriptions', search: { new: '1' } })}
              >
                <MenuItemIcon>
                  <RepeatIcon />
                </MenuItemIcon>
                Add subscription
              </MenuItem>
              <MenuItem onSelect={() => void navigate({ to: '/debts', search: { new: '1' } })}>
                <MenuItemIcon>
                  <ReceiptTextIcon />
                </MenuItemIcon>
                Add debt
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <Link to="/budgets" search={{}} class={itemClass}>
          <TargetIcon class="size-4.5" />
          <span>Budgets</span>
        </Link>
        <Link to="/bills" search={{}} class={itemClass}>
          <CalendarIcon class="size-4.5" />
          <span>Bills</span>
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
    () => allLinks.find((item) => item.to === pathname())?.label ?? 'Dashboard',
  );

  return (
    <div class="min-h-dvh bg-(--ui-background) text-(--ui-foreground) md:flex">
      <Show when={isLoading()}>
        <div
          aria-hidden="true"
          class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-(--ui-foreground)/75"
        />
      </Show>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      <aside
        aria-label="Sidebar"
        class="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-e md:border-(--ui-border) md:bg-(--ui-sidebar)"
      >
        <SidebarContent
          user={context().user}
          pending={vm.pending()}
          error={vm.error()}
          onSignOut={() => void vm.signOut()}
          onOpenCommand={() => setCommandOpen(true)}
          showBrand
        />
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-(--ui-border) bg-(--ui-background)/95 ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-2.5 backdrop-blur-xs md:hidden">
          <div class="flex min-w-0 items-center gap-2.5">
            <Drawer side="left" preventEdgeSwipe open={drawerOpen()} onOpenChange={setDrawerOpen}>
              <DrawerTrigger aria-label="Open navigation">
                <MenuIcon />
              </DrawerTrigger>
              <DrawerBackdrop />
              <DrawerContent class="flex h-full w-68 flex-col gap-0 bg-(--ui-sidebar) p-0">
                <div class="flex items-center justify-between border-b border-(--ui-border) px-4 py-3">
                  <DrawerTitle class="flex items-center">
                    <Link
                      to="/"
                      aria-label="Finn"
                      onClick={() => setDrawerOpen(false)}
                      class="inline-flex items-center text-(--ui-foreground) transition-opacity hover:opacity-80"
                    >
                      <FinnWordmark class="h-3.5 w-auto shrink-0" />
                    </Link>
                    <span class="sr-only">Finn</span>
                  </DrawerTitle>
                  <DrawerClose
                    aria-label="Close navigation"
                    class="border-0 bg-transparent text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                  >
                    <XIcon />
                  </DrawerClose>
                </div>
                <SidebarContent
                  user={context().user}
                  pending={vm.pending()}
                  error={vm.error()}
                  onSignOut={() => {
                    setDrawerOpen(false);
                    void vm.signOut();
                  }}
                  onOpenCommand={() => setCommandOpen(true)}
                  onNavigate={() => setDrawerOpen(false)}
                />
              </DrawerContent>
            </Drawer>
            <Link
              to="/"
              aria-label="Finn"
              class="inline-flex shrink-0 items-center text-(--ui-foreground) transition-opacity hover:opacity-80"
            >
              <FinnLogomark class="h-3 w-auto shrink-0" />
            </Link>
            <span aria-hidden="true" class="h-3.5 w-px shrink-0 bg-(--ui-border)" />
            <span class="truncate text-sm font-semibold">{currentTitle()}</span>
          </div>
          <div class="flex items-center gap-2">
            <Button
              aria-label="Open command menu"
              class="border-0 bg-transparent px-2 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
              onClick={() => setCommandOpen(true)}
            >
              <SearchIcon />
            </Button>
            <Avatar class="size-7 shrink-0 rounded-full">
              <AvatarFallback>
                <span aria-hidden="true">{initialsOf(context().user.name)}</span>
              </AvatarFallback>
            </Avatar>
          </div>
        </header>

        <main class="min-w-0 flex-1 px-4 pt-6 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:px-6 md:pb-8 lg:px-8">
          <div class="mx-auto max-w-5xl">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
