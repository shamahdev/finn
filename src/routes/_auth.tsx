import { Outlet, createFileRoute, redirect } from '@tanstack/solid-router';

import { getSessionUser } from '../presentation/auth/auth.functions';
import { FinnMark } from '../presentation/components/brand-mark';

export const Route = createFileRoute('/_auth')({
  beforeLoad: async () => {
    const user = await getSessionUser();
    if (user?.emailVerified) {
      throw redirect({ to: '/' });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <main class="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-4 py-12">
      <div class="flex items-center gap-2 text-lg font-semibold">
        <FinnMark />
        <span>Finn</span>
      </div>
      <Outlet />
    </main>
  );
}
