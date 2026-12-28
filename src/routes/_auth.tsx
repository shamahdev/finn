import { Link, Outlet, createFileRoute, redirect } from '@tanstack/solid-router';

import { getSessionUser } from '../presentation/auth/auth.functions';
import { FinnWordmark } from '../presentation/components/brand-mark';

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
    <div class="flex min-h-dvh flex-col overflow-x-clip bg-(--ui-background)">
      <header class="mx-auto flex h-14 w-full max-w-5xl items-center ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[env(safe-area-inset-top,0px)] sm:px-6">
        <Link
          to="/sign-in"
          aria-label="Finn"
          class="inline-flex shrink-0 items-center rounded-sm text-(--ui-foreground) transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ui-ring-border)"
        >
          <FinnWordmark class="h-3.5 w-auto shrink-0" />
        </Link>
      </header>
      <main class="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 pb-[max(3rem,env(safe-area-inset-bottom,0px))]">
        <div class="finn-card flex flex-col gap-5 p-5 sm:p-7">
          <Outlet />
        </div>
        <p class="mt-5 text-center text-xs text-(--ui-muted-foreground)">
          Private personal finance tracking for IDR and USD accounts.
        </p>
      </main>
    </div>
  );
}
