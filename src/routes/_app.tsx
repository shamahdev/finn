import { Link, Outlet, createFileRoute, redirect } from '@tanstack/solid-router';
import { For } from 'solid-js';

import { getSessionUser } from '../presentation/auth/auth.functions';
import { FinnMark } from '../presentation/components/brand-mark';
import {
  ArrowLeftRightIcon,
  BanknoteIcon,
  HomeIcon,
  ReceiptTextIcon,
  RepeatIcon,
  SettingsIcon,
  TagsIcon,
  WalletCardsIcon,
} from '../presentation/components/icons';

export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    const user = await getSessionUser();
    if (!user) {
      throw redirect({ to: '/sign-in' });
    }
    if (!user.emailVerified) {
      throw redirect({ to: '/verify', search: { email: user.email } });
    }
    return { user };
  },
  component: AppLayout,
});

const links = [
  { to: '/', label: 'Home', icon: HomeIcon },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRightIcon },
  { to: '/accounts', label: 'Accounts', icon: WalletCardsIcon },
  { to: '/subscriptions', label: 'Subscriptions', icon: RepeatIcon },
  { to: '/salaries', label: 'Salaries', icon: BanknoteIcon },
  { to: '/debts', label: 'Debts', icon: ReceiptTextIcon },
  { to: '/categories', label: 'Categories', icon: TagsIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
] as const;

function AppLayout() {
  return (
    <div class="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
      <nav aria-label="Main" class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to="/" class="inline-flex items-center gap-2 text-lg font-semibold no-underline">
          <FinnMark />
          <span>Finn</span>
        </Link>
        <For each={links}>
          {(link) => {
            const Icon = link.icon;
            return (
              <Link
                to={link.to}
                activeOptions={{ exact: true }}
                class="inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline data-[status=active]:font-semibold"
              >
                <Icon class="size-4" />
                <span>{link.label}</span>
              </Link>
            );
          }}
        </For>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
