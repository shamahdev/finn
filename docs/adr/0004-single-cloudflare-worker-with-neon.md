# One Cloudflare Worker, Neon through Hyperdrive, Effect on the server only

> Storage was later moved from Neon Postgres + Hyperdrive to Cloudflare D1 (see ADR 0007). The single-Worker and server-only Effect decisions remain in place.

A single Cloudflare Worker serves the TanStack Start app, the `/mcp` endpoint and the daily Cron Trigger (Subscription and Salary posting, Exchange rate refresh). The MCP server is stateless, built with `createMcpHandler` from Cloudflare's `agents` package (ADR 0003). Data lives in Neon Postgres, reached through Hyperdrive, with Drizzle for the schema and migrations so Better Auth and the app share one schema.

Effect runs on the server only: domain, use cases and repositories. ViewModels on the client are plain Solid primitives that call TanStack server functions. Running Effect in the browser too would add bundle size and a second runtime for a few screens of state.

## Considered Options

- **`@effect/sql-pg` instead of Drizzle.** It fits Effect better, but Better Auth would then need a separate schema setup. `@effect/sql-drizzle` targets Effect 3 and does not work with Effect 4.
