// Agent discovery documents served alongside `/mcp` (Rat Stack agent-front-door pattern).

export const mcpDiscoveryCard = (origin: string) => ({
  name: 'Finn',
  description:
    'Personal finance tracker for accounts, transactions, budgets, bills, and net worth.',
  version: '1.0.0',
  endpoint: `${origin}/mcp`,
  transport: 'streamable-http',
  stateless: true,
  authentication: {
    type: 'apiKey',
    headers: ['x-api-key', 'authorization'],
    scheme: 'Bearer',
    prefix: 'finn_',
    browserlessSignupTools: ['register', 'verify_email', 'login'],
  },
  documentation: `${origin}/llms.txt`,
});

export const llmsTxt = (origin: string) => `# Finn

> Personal finance tracker with a stateless MCP server for AI agents.

## Connect

- **MCP endpoint:** \`${origin}/mcp\` (Streamable HTTP, stateless)
- **Discovery card:** \`${origin}/.well-known/mcp.json\`
- **Auth:** Send a Personal key (\`finn_...\`) in \`x-api-key\` or \`Authorization: Bearer <key>\`.
- **Browserless onboarding:** Call \`register\`, \`verify_email\`, and \`login\` on \`/mcp\` to create an account and receive a Personal key.

## Main MCP tools

- **Accounts:** \`list_accounts\`, \`add_account\`
- **Categories:** \`list_categories\`, \`add_category\`
- **Transactions:** \`period_summary\`, \`record_transaction\`, \`edit_transaction\`, \`delete_transaction\`
- **Templates:** \`list_templates\`, \`add_template\`, \`edit_template\`, \`delete_template\`, \`record_template\`
- **Budgets:** \`list_budgets\`, \`set_budget\`, \`remove_budget\`
- **Subscriptions:** \`list_subscriptions\`, \`add_subscription\`
- **Salaries:** \`list_salaries\`, \`add_salary\`, \`pay_salary_early\`
- **Debts & net worth:** \`list_debts\`, \`add_debt\`, \`edit_debt\`, \`pay_installment\`, \`delete_debt\`, \`net_worth\`
- **Reset:** \`reset_data\` deletes everything the user recorded. The first call only previews and returns a confirmation phrase; send it back after the user agrees.

## Conventions

- Dates use \`YYYY-MM-DD\` in \`Asia/Jakarta\`.
- Tool amounts use major currency units (for example \`45000\` for Rp45.000, \`12.5\` for US$12.50).
- Every user has an active \`Cash\` account by default.
`;

export const serveAgentDiscovery = (request: Request): Response | null => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return null;
  }
  const url = new URL(request.url);
  if (url.pathname === '/.well-known/mcp.json') {
    return Response.json(mcpDiscoveryCard(url.origin), {
      headers: {
        'cache-control': 'public, max-age=300',
      },
    });
  }
  if (url.pathname === '/llms.txt') {
    return new Response(llmsTxt(url.origin), {
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    });
  }
  return null;
};
