# Finn

A personal finance tracker for people in Indonesia. `GLOSSARY.md` defines the domain terms, and `docs/adr/` records the decisions behind the stack.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/shamahdev/finn)

## Stack

One Cloudflare Worker runs a TanStack Start app built with Solid 2 and ui-sdk (ADR 0004). Data lives in Cloudflare D1 (SQLite, ADR 0007). Drizzle owns the schema and SQL migrations. Better Auth handles sign-up and sign-in, with a 6-digit email code sent through Resend. Effect 4 runs on the server only.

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
2. Copy `.dev.vars.example` to `.dev.vars` and fill in the Worker secrets. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`.
3. Run `pnpm db:migrate` to apply migrations to the local D1 SQLite database, then `pnpm dev`. `BETTER_AUTH_URL` must match the port the dev server prints.

## Scripts

| Script                                             | What it does                                                   |
| -------------------------------------------------- | -------------------------------------------------------------- |
| `pnpm dev`                                         | Starts the app on port 3000                                    |
| `pnpm test`                                        | Runs the Vitest suite                                          |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Checks that also run in the pre-commit hook                    |
| `pnpm db:generate`                                 | Writes a SQLite migration after a change to the Drizzle schema |
| `pnpm db:migrate`                                  | Applies pending migrations to the local D1 database            |
| `pnpm db:migrate:remote`                           | Applies pending migrations to the remote D1 database           |
| `pnpm cf-typegen`                                  | Regenerates `worker-configuration.d.ts` from `wrangler.jsonc`  |
| `pnpm deploy`                                      | Builds, applies remote D1 migrations, and deploys the Worker   |

## Personal keys

A User creates a Personal key in Settings. Server functions accept it instead of a session, in an `x-api-key` header (or `Authorization: Bearer finn_...`). A read-only key works for GET server functions only; a read-write key works for the rest, except the session-only ones below. Solid's server-function handler rejects a POST without same-origin proof, so a script that writes also sends `Origin: <Finn's URL>`. The server functions that manage keys and reset data need a signed-in session. Finn stores only the hash of each key.

## MCP server

`/mcp` serves a stateless MCP server over Streamable HTTP (ADR 0003), built with `createMcpHandler` from Cloudflare's `agents` package. It serves MCP draft `2026-07-28` clients and 2025-era Streamable HTTP clients.

### Quick start for your agent

Copy this prompt into your agent:

```text
Connect to my Finn personal finance tracker via MCP at https://<your-finn-host>/mcp (Streamable HTTP).

1. Optional: install the Finn skill with `npx skills@latest add shamahdev/finn --skill finn` (or read https://raw.githubusercontent.com/shamahdev/finn/main/.agents/skills/finn/SKILL.md).
2. If I give you a Personal key (`finn_...`), add it as `x-api-key` (or `Authorization: Bearer <key>`) on the `finn` MCP server and call `whoami`.
3. If I do not have a key yet:
   - Add the `finn` MCP server at https://<your-finn-host>/mcp without credentials.
   - Ask for my name, email, and a password (8 to 128 characters), then call `register`.
   - Ask for the 6-digit email verification code and call `verify_email`.
   - Call `login` to get a read-write Personal key (`finn_...`), set `x-api-key` to that key, and reconnect.
4. Call `list_accounts` and `list_categories` before writing. Pass amounts in major units (`45000` for Rp45.000, `12.5` for US$12.50) and dates as `YYYY-MM-DD` in `Asia/Jakarta`.
```

### Register and connect without a browser

1. Add Finn's `/mcp` endpoint to your MCP client with no credentials yet:

```json
{
  "mcpServers": {
    "finn": {
      "type": "http",
      "url": "https://<your-finn-host>/mcp"
    }
  }
}
```

2. Call `register` with `name`, `email`, and `password` (8 to 128 characters). Finn emails a 6-digit verification code.
3. Call `verify_email` with `email` and the 6-digit `code`.
4. Call `login` with `email` and `password`. Finn returns a read-write Personal key (`finn_...`) once.
5. Add that key to your MCP client headers and reconnect:

```json
{
  "mcpServers": {
    "finn": {
      "type": "http",
      "url": "https://<your-finn-host>/mcp",
      "headers": {
        "x-api-key": "finn_..."
      }
    }
  }
}
```

`register`, `verify_email`, and `login` share a rate limit of 10 calls a minute per IP and tool (`AUTH_LIMITER`).

### Connect an existing User

Create a Personal key in Settings (`Read only` or `Read and write`), then add it to the `headers` block above as `x-api-key` (or `Authorization: Bearer finn_...`). A read-only key cannot call write tools. Authenticated tools cover Accounts, Categories, Transactions, Period summary, Subscriptions, Salaries, Debts, Net worth, and Reset. `reset_data` deletes nothing on its first call: it returns the record counts and a confirmation phrase, which the agent sends back after the User agrees.

Agents can load the repository skill at [`.agents/skills/finn/SKILL.md`](.agents/skills/finn/SKILL.md) for the full tool reference, unit rules, and sign-up steps.

## Deploying

### One-click deploy

Click **Deploy to Cloudflare** at the top of this README. Cloudflare forks the repo, provisions the `DB` D1 database from `wrangler.jsonc`, applies `drizzle/` migrations, and deploys the Worker.

After the first deploy, set the Worker secrets in the Cloudflare dashboard (or with `wrangler secret put` below) and set `EMAIL_FROM` in `wrangler.jsonc` to your Resend sender address.

### Manual deploy

Create the D1 database once (or let Deploy to Cloudflare create it), put its `database_id` in `wrangler.jsonc` if deploying manually from your machine, and set the secrets once per environment:

```bash
pnpm wrangler d1 create finn
pnpm wrangler secret put BETTER_AUTH_SECRET
pnpm wrangler secret put BETTER_AUTH_URL
pnpm wrangler secret put RESEND_API_KEY
# Optional: "Continue with Google" appears once both are set.
pnpm wrangler secret put GOOGLE_CLIENT_ID
pnpm wrangler secret put GOOGLE_CLIENT_SECRET
```

Then run `pnpm deploy` to build, apply pending D1 migrations, and deploy the Worker.

The Google OAuth client needs `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI. Passkeys use the hostname of `BETTER_AUTH_URL` as their relying party ID, so a passkey made on one host does not work on another.
