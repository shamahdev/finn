import { describe, expect, it } from 'vitest';

import { serveAgentDiscovery } from './discovery';

describe('Agent discovery', () => {
  it('serves /.well-known/mcp.json with the stateless /mcp endpoint', async () => {
    const response = serveAgentDiscovery(
      new Request('https://finn.shamah.dev/.well-known/mcp.json'),
    );
    expect(response).not.toBeNull();
    expect(response?.status).toBe(200);
    expect(response?.headers.get('content-type')).toContain('application/json');

    const body: unknown = await response?.json();
    expect(body).toMatchObject({
      name: 'Finn',
      endpoint: 'https://finn.shamah.dev/mcp',
      transport: 'streamable-http',
      stateless: true,
      documentation: 'https://finn.shamah.dev/llms.txt',
    });
  });

  it('serves /llms.txt as Markdown with MCP connection instructions', async () => {
    const response = serveAgentDiscovery(new Request('https://finn.shamah.dev/llms.txt'));
    expect(response).not.toBeNull();
    expect(response?.status).toBe(200);
    expect(response?.headers.get('content-type')).toContain('text/markdown');

    const body = await response?.text();
    expect(body).toContain('https://finn.shamah.dev/mcp');
    expect(body).toContain('https://finn.shamah.dev/.well-known/mcp.json');
    expect(body).toContain('x-api-key');
    expect(body).toContain('edit_transaction');
    expect(body).toContain('delete_transaction');
    expect(body).toContain('edit_debt');
    expect(body).toContain('delete_debt');
    expect(body).toContain('reset_data');
  });

  it('lists the Template tools in /llms.txt', async () => {
    const response = serveAgentDiscovery(new Request('https://finn.shamah.dev/llms.txt'));

    const body = await response?.text();
    expect(body).toContain('list_templates');
    expect(body).toContain('record_template');
  });

  it('ignores non-discovery paths and POST requests', () => {
    expect(serveAgentDiscovery(new Request('https://finn.shamah.dev/'))).toBeNull();
    expect(
      serveAgentDiscovery(
        new Request('https://finn.shamah.dev/.well-known/mcp.json', { method: 'POST' }),
      ),
    ).toBeNull();
  });
});
