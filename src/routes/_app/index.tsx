import { createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';

import { FormMessage } from '../../presentation/components/form-message';
import { createHomeViewModel } from '../../presentation/home/home.view-model';

export const Route = createFileRoute('/_app/')({
  head: () => ({ meta: [{ title: 'Finn' }] }),
  component: Home,
});

function Home() {
  const context = Route.useRouteContext();
  const vm = createHomeViewModel();

  return (
    <main class="mx-auto flex max-w-2xl flex-col items-start gap-4 px-4 py-12">
      <h1 class="text-2xl font-semibold">Hi, {context().user.name}</h1>
      <p>You are signed in as {context().user.email}.</p>
      <FormMessage error={vm.error()} />
      <Button disabled={vm.pending()} onClick={() => vm.signOut()}>
        Sign out
      </Button>
    </main>
  );
}
