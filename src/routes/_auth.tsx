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
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 pt-[max(2rem,env(safe-area-inset-top,0px))] pb-[max(2rem,env(safe-area-inset-bottom,0px))]">
      <div class="flex items-center">
        <FinnWordmark class="h-4 w-auto shrink-0 text-(--ui-foreground)" label="Finn" />
      </div>
      <div class="flex flex-col gap-5 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-6 shadow-xs">
        <Outlet />
      </div>
    </main>
  );
}
