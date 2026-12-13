import { createFileRoute, redirect } from '@tanstack/solid-router';

export const Route = createFileRoute('/_app/salaries')({
  validateSearch: (search: { new?: unknown }): { new?: '1' } =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/bills',
      search: { tab: 'salaries', new: search.new },
      replace: true,
    });
  },
});
