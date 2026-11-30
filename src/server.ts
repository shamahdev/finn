import handler from '@tanstack/solid-start/server-entry';

import { createAuth } from './infrastructure/auth/auth';
import { runDailyJobs } from './infrastructure/cron/daily-jobs';
import { FinnMcp } from './infrastructure/mcp/finn-mcp';
import type { McpProps } from './infrastructure/mcp/finn-mcp';

export { FinnMcp };

const mcp = FinnMcp.serve('/mcp', { binding: 'MCP_OBJECT' });

const personalKeyFrom = (headers: Headers) =>
  headers.get('x-api-key') ??
  headers.get('authorization')?.match(/^Bearer\s+(finn_\S+)$/i)?.[1] ??
  null;

// Resolves the Personal key, if any, before the request reaches the session's
// Durable Object, which reads the result as its props.
const mcpProps = async (request: Request): Promise<McpProps> => {
  const clientIp = request.headers.get('cf-connecting-ip') ?? undefined;
  const key = personalKeyFrom(request.headers);
  if (key === null) {
    return { clientIp };
  }
  const result = await createAuth({ cookies: false }).api.verifyApiKey({ body: { key } });
  if (!result.valid || !result.key) {
    return {
      clientIp,
      keyError: 'Finn refused the Personal key: it is unknown, revoked or expired.',
    };
  }
  const granted = result.key.permissions?.finn ?? [];
  return {
    clientIp,
    keyUserId: result.key.referenceId,
    keyAccess: granted.includes('write') ? 'write' : 'read',
  };
};

export default {
  fetch: async (request, env, context) => {
    if (new URL(request.url).pathname.startsWith('/mcp')) {
      return mcp.fetch(request, env, Object.assign(context, { props: await mcpProps(request) }));
    }
    return handler.fetch(request);
  },
  scheduled: (_controller, _env, context) => {
    context.waitUntil(runDailyJobs());
  },
} satisfies ExportedHandler<Env>;
