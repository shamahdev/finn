import handler from '@tanstack/solid-start/server-entry';

import { runDailyJobs } from './infrastructure/cron/daily-jobs';

export default {
  fetch: (request) => handler.fetch(request),
  scheduled: (_controller, _env, context) => {
    context.waitUntil(runDailyJobs());
  },
} satisfies ExportedHandler<Env>;
