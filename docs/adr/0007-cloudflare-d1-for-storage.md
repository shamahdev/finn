# Cloudflare D1 for storage

Finn stores its data in Cloudflare D1 (SQLite) instead of Neon Postgres through Hyperdrive, superseding the database choice in ADR 0004.

Keeping the Worker, Cron Triggers, rate limiter, and database inside one Cloudflare account simplifies operations and local development. It also enables one-click self-hosting with Cloudflare's Deploy to Cloudflare button, which provisions the D1 database from `wrangler.jsonc` and applies the SQL migrations in `drizzle/` without external database setup.

Drizzle ORM still owns the schema and SQL migrations, so Better Auth and the application repositories share one SQLite schema. Because D1 does not support interactive multi-statement SQL transactions across round-trips, use cases run directly against the D1 binding and use `db.batch` where multiple writes must succeed together (such as inserting a Debt and its Installments).

## Considered Options

- **Keep Neon Postgres through Hyperdrive.** Postgres provides interactive transactions and native `uuid` and `enum` types, but self-hosters must manage a separate Neon project, configure Hyperdrive with query caching disabled, and run migrations against an external connection string.
- **One Durable Object SQLite database per User.** Offers strong per-user isolation, but Better Auth's global tables (`user`, `session`, `apikey`, `passkey`) and the shared `exchange_rate` table still require a global database like D1, adding a second store.
