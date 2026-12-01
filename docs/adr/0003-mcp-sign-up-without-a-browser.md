# Sign-up and sign-in through MCP tools, without a browser

A User can register and sign in from an MCP client without opening a browser. The MCP server exposes three tools that work without credentials: `register` (email and password), `verify_email` (a 6-digit code sent by email) and `login`. A successful `login` returns a read-write Personal key. The client then reconnects with that key in the `x-api-key` header (or `Authorization: Bearer finn_...`), and every other tool reads the User from the key on each request.

The MCP server is stateless: it uses `createMcpHandler` from Cloudflare's `agents` package on MCP SDK v2, with a fresh server for each request.

## Considered Options

- **MCP OAuth with dynamic client registration.** This is the protocol's standard flow, and it keeps passwords out of the MCP client. We rejected it because it sends the User to a browser, and the goal is to use Finn entirely from an agent.
- **`login` binds the current MCP session to the User.** This was the first design, built on the `McpAgent` Durable Object. `McpAgent` is deprecated in `agents` 0.34, and MCP draft `2026-07-28` removes sessions, so there is no session left to bind. Replaced on 1 December 2026.
- **A `personalKey` argument on every tool.** It would let one conversation log in and keep going without reconnecting. We rejected it because the key would appear in every tool call that a client logs.

## Consequences

- Passwords pass through the MCP client, so the unauthenticated tools are rate limited (10 calls a minute per IP and tool) and email verification is required.
- After `login`, the User or agent must add the key to the client's MCP configuration once. Until then, the other tools answer "Not signed in".
- The Worker needs no Durable Object for MCP (see ADR 0004).
