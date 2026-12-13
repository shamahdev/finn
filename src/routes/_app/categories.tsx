import { createFileRoute, redirect } from '@tanstack/solid-router';

export const Route = createFileRoute('/_app/categories')({
  beforeLoad: () => {
    throw redirect({ to: '/settings', search: { tab: 'categories' }, replace: true });
  },
});
