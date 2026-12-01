import { createFileRoute } from '@tanstack/solid-router';

import { createAuth } from '../../../infrastructure/auth/auth';

// Better Auth's HTTP endpoints, for the Google redirect and the passkey
// ceremonies that run in the browser.
const handle = ({ request }: { request: Request }) => createAuth().handler(request);

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: handle, POST: handle } },
});
