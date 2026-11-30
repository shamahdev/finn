# Sign-up and sign-in through MCP tools, without a browser

A User can register and sign in from an MCP client without opening a browser. The MCP server exposes three tools that work without credentials: `register` (email and password), `verify_email` (a 6-digit code sent by email) and `login`. A successful `login` binds the current MCP session to the User and returns a Personal key for later sessions.

## Considered Options

- **MCP OAuth with dynamic client registration.** This is the protocol's standard flow, and it keeps passwords out of the MCP client. We rejected it because it sends the User to a browser, and the goal is to use Finn entirely from an agent.

## Consequences

- Passwords pass through the MCP client, so the unauthenticated tools are rate limited and email verification is required.
- MCP sessions need per-session state, which is why the MCP server runs as a Durable Object (see ADR 0004).
