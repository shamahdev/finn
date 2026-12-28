# Authentication and MCP Setup

Finn serves a stateless Streamable HTTP MCP endpoint at `<finn-url>/mcp`. Every request must carry its own Personal key once authenticated.

## Option A: Register Without a Browser

1. Configure the MCP client using the `unauthenticated` block in `assets/mcp-config.json`.
2. Call `register` with `name`, `email`, and `password` (8 to 128 characters). Finn emails a 6-digit verification code.
3. Ask the User for the 6-digit code, then call `verify_email` with `email` and `code`.
4. Call `login` with `email` and `password`. Finn returns a read-write Personal key (`finn_...`) once.
5. Update the MCP client configuration to match the `authenticated` block in `assets/mcp-config.json` and reconnect.
6. Call `whoami` to verify the authenticated session.

`register`, `verify_email`, and `login` share a rate limit of 10 calls per minute per IP and tool.

## Option B: Connect With an Existing Personal Key

1. Ask the User to create a Personal key in Finn Settings (`Read only` or `Read and write`).
2. Configure the MCP client using the `authenticated` block in `assets/mcp-config.json`. Finn accepts either `x-api-key: finn_...` or `Authorization: Bearer finn_...`.
3. Call `whoami` to confirm `userId` and whether `access` is `read` or `write`.

## Personal Key Constraints

- Read-only Personal keys fail on all write tools.
- Personal keys cannot create or revoke other Personal keys.
- Direct HTTP `POST` calls to TanStack Start server functions (outside `/mcp`) require an `Origin: <finn-url>` header.
