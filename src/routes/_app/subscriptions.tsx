import { createFileRoute, redirect } from '@tanstack/solid-router';

export const Route = createFileRoute('/_app/subscriptions')({
  validateSearch: (search: { new?: unknown }): { new?: '1' } =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/bills',
      search: { tab: 'subscriptions', new: search.new },
      replace: true,
    });
  },
});
