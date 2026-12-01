import { Outlet, createFileRoute, redirect } from '@tanstack/solid-router';

import { getSessionUser } from '../presentation/auth/auth.functions';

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
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 pt-[max(2rem,env(safe-area-inset-top,0px))] pb-[max(2rem,env(safe-area-inset-bottom,0px))]">
      <Outlet />
    </main>
  );
}
