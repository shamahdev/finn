import { Outlet, createFileRoute, redirect } from '@tanstack/solid-router';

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
    <div class="flex min-h-dvh flex-col bg-(--ui-background)">
      <header class="mx-auto flex h-16 w-full max-w-5xl items-center px-6">
        <FinnWordmark class="h-4 w-auto shrink-0 text-(--finn-forest)" label="Finn" />
      </header>
      <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-[max(3rem,env(safe-area-inset-bottom,0px))]">
        <div class="flex flex-col gap-5 rounded-3xl border border-(--ui-border) bg-(--ui-surface) p-6 shadow-sm sm:p-8">
          <Outlet />
        </div>
        <p class="mt-6 text-center text-xs text-(--ui-muted-foreground)">
          Private personal finance tracking for IDR and USD accounts.
        </p>
      </main>
    </div>
  );
}
