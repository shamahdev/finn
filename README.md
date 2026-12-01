# Finn

A personal finance tracker for people in Indonesia. `GLOSSARY.md` defines the domain terms, and `docs/adr/` records the decisions behind the stack.

## Stack

One Cloudflare Worker runs a TanStack Start app built with Solid 2 and ui-sdk (ADR 0004). Data lives in Neon Postgres, reached through Hyperdrive. Drizzle owns the schema and migrations. Better Auth handles sign-up and sign-in, with a 6-digit email code sent through Resend. Effect 4 runs on the server only.

## Code layout

```
src/
  domain/<module>/          entities, value objects and errors as Effect Schema
  application/<module>/     use cases as Effect functions; repository ports as Context services
  infrastructure/           Drizzle schema and repositories, Better Auth, Resend
  presentation/<screen>/    ViewModels (plain Solid primitives) and server functions
  routes/                   Views: route components built with ui-sdk
drizzle/                    generated SQL migrations
```

A use case depends only on its ports. Tests provide in-memory Layers for them (see `src/application/user/set-up-new-user.test.ts`). The Worker provides the Drizzle Layers from `src/infrastructure/repositories/drizzle.ts`.

## Local setup

1. Run `pnpm install`. It also installs the lefthook pre-commit hook.
2. Copy `.env.example` to `.env`. Drizzle Kit and the local Hyperdrive binding read the Neon connection string from it.
3. Copy `.dev.vars.example` to `.dev.vars` and fill in the Worker secrets. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`.
4. Run `pnpm db:migrate`, then `pnpm dev`. `BETTER_AUTH_URL` must match the port the dev server prints.

## Scripts

| Script                                             | What it does                                                  |
| -------------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                         | Starts the app on port 3000                                   |
| `pnpm test`                                        | Runs the Vitest suite                                         |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Checks that also run in the pre-commit hook                   |
| `pnpm db:generate`                                 | Writes a migration after a change to the Drizzle schema       |
| `pnpm db:migrate`                                  | Applies pending migrations to the database in `.env`          |
| `pnpm cf-typegen`                                  | Regenerates `worker-configuration.d.ts` from `wrangler.jsonc` |
| `pnpm deploy`                                      | Builds and deploys the Worker                                 |

## Personal keys

A User creates a Personal key in Settings. Server functions accept it instead of a session, in an `x-api-key` header (or `Authorization: Bearer finn_...`). A read-only key works for GET server functions only; a read-write key works for all of them. Solid's server-function handler rejects a POST without same-origin proof, so a script that writes also sends `Origin: <Finn's URL>`. Keys are managed only from a signed-in session, and Finn stores only their hash.

## MCP server

`/mcp` serves a stateless MCP server over Streamable HTTP (ADR 0003), built with `createMcpHandler` from Cloudflare's `agents` package. It serves MCP draft `2026-07-28` clients and 2025-era Streamable HTTP clients.

- Without credentials, a client can call `register`, `verify_email` and `login`. They share a limit of 10 calls a minute per IP and tool (`AUTH_LIMITER`). `login` returns a read-write Personal key.
- Every other tool needs a Personal key in `x-api-key` (or `Authorization: Bearer finn_...`): add the key from `login`, or one made in Settings, to the MCP client's configuration and reconnect. A read-only key cannot call write tools.
- The other tools call the same use cases as the screens: Accounts, Categories, Transactions, Period summary, Subscriptions, Salaries, Debts and Net worth.

## Deploying

The Worker reads `HYPERDRIVE` and `EMAIL_FROM` from `wrangler.jsonc`. The Hyperdrive config must have query caching turned off (`wrangler hyperdrive update <id> --caching-disabled`). With caching on, Better Auth reads a cached empty result for a User created seconds earlier, and email verification fails with "User not found". Set the secrets once per environment:

```bash
pnpm wrangler secret put BETTER_AUTH_SECRET
pnpm wrangler secret put BETTER_AUTH_URL
pnpm wrangler secret put RESEND_API_KEY
# Optional: "Continue with Google" appears once both are set.
pnpm wrangler secret put GOOGLE_CLIENT_ID
pnpm wrangler secret put GOOGLE_CLIENT_SECRET
```

The Google OAuth client needs `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI. Passkeys use the hostname of `BETTER_AUTH_URL` as their relying party ID, so a passkey made on one host does not work on another.
