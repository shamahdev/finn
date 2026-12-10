## Agent skills

### Issue tracker

Issues live in GitHub Issues for `shamahdev/finn`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## UI SDK

Before using ui-sdk, follow the `ui-sdk` skill if it's installed, and read `node_modules/@ui-sdk/solid/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/solid/docs/core.md` by heading, and read `rendering.md` next to it.

## Writing

All prose (docs, ADRs, `GLOSSARY.md`, issues, PR bodies, UI copy) follows [academic-humanizer](https://github.com/AIScientists-Dev/academic-humanizer/blob/main/SKILL.md). In practice:

- No em-dashes. Use commas, colons, parentheses or separate sentences.
- No AI vocabulary or filler: delve, leverage, seamless, robust, pivotal, showcase, "it is worth noting", "in order to".
- No hype or empty intensifiers. Name the specific thing instead of saying "comprehensive" or "powerful".
- One idea per sentence. Split sentences past about 30 words.
- Back each claim with a number, example or reference, and keep verbs no stronger than the evidence.

## Stack practices

Finn adopts Effect, Cloudflare, and agent-interface practices from `ratstack.sh`:

- **Query budgets:** Never query D1 inside a loop over rows. Use `Effect.all(..., { concurrency: 'unbounded' })` in page loaders and keep statement-count fences in `home-view.test.ts` and `manage-budgets.test.ts`.
- **Provider timeouts and cron bounds:** Pass an explicit `AbortSignal.timeout(...)` on external HTTP fetches (such as `FRANKFURTER_TIMEOUT_MS` in `src/infrastructure/exchange-rate/frankfurter.ts`). Bound background fan-out concurrency (`CRON_CONCURRENCY = 4`) and isolate per-item errors so one failed posting does not abort the batch.
- **Scoped route invalidation:** Mutations call `invalidateAppData(router)` from `src/presentation/components/invalidate-data.ts` rather than `router.invalidate()`, so `/_app` auth checks do not stall every action.
- **Agent front door:** Keep `/.well-known/mcp.json` and `/llms.txt` in `src/infrastructure/mcp/discovery.ts` aligned with `/mcp` whenever tools or auth rules change.

## Checks

A lefthook pre-commit hook runs `pnpm typecheck`, `oxlint` and `oxfmt --check` on staged files. Run `pnpm format` and `pnpm lint:fix` to fix what it reports. Lint rules come from `@cloudflare/oxlint-config`, with its React-only rules turned off for Solid in `oxlint.config.ts`.

End-to-end tests use e2e; read .agents/skills/e2e/SKILL.md before writing or running one.
