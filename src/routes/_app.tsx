import { Link, Outlet, createFileRoute, redirect } from '@tanstack/solid-router';
import { For } from 'solid-js';

import { getSessionUser } from '../presentation/auth/auth.functions';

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
  { to: '/', label: 'Home' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/accounts', label: 'Accounts' },
  { to: '/subscriptions', label: 'Subscriptions' },
  { to: '/salaries', label: 'Salaries' },
  { to: '/debts', label: 'Debts' },
  { to: '/categories', label: 'Categories' },
  { to: '/settings', label: 'Settings' },
] as const;

function AppLayout() {
  return (
    <div class="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
      <nav aria-label="Main" class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span class="text-lg font-semibold">Finn</span>
        <For each={links}>
          {(link) => (
            <Link
              to={link.to}
              activeOptions={{ exact: true }}
              class="text-sm underline-offset-4 hover:underline data-[status=active]:font-semibold"
            >
              {link.label}
            </Link>
          )}
        </For>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
