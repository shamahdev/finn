import { Outlet, createFileRoute, redirect } from '@tanstack/solid-router';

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
  component: Outlet,
});
