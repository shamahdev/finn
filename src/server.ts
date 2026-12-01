import handler from '@tanstack/solid-start/server-entry';

import { runDailyJobs } from './infrastructure/cron/daily-jobs';
import { serveMcp } from './infrastructure/mcp/finn-mcp';

export default {
  fetch: (request, env, context) =>
    new URL(request.url).pathname === '/mcp'
      ? serveMcp(request, env, context)
      : handler.fetch(request),
  scheduled: (_controller, _env, context) => {
    context.waitUntil(runDailyJobs());
  },
} satisfies ExportedHandler<Env>;
