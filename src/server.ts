import handler from '@tanstack/solid-start/server-entry';

import { runDailyJobs } from './infrastructure/cron/daily-jobs';
import { serveAgentDiscovery } from './infrastructure/mcp/discovery';
import { serveMcp } from './infrastructure/mcp/finn-mcp';

export default {
  fetch: (request, env, context) => {
    const discovery = serveAgentDiscovery(request);
    if (discovery) {
      return discovery;
    }
    return new URL(request.url).pathname === '/mcp'
      ? serveMcp(request, env, context)
      : handler.fetch(request);
  },
  scheduled: (_controller, _env, context) => {
    context.waitUntil(runDailyJobs());
  },
} satisfies ExportedHandler<Env>;
