# AGENTS.md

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

## Checks

A lefthook pre-commit hook runs `pnpm typecheck`, `oxlint` and `oxfmt --check` on staged files. Run `pnpm format` and `pnpm lint:fix` to fix what it reports. Lint rules come from `@cloudflare/oxlint-config`, with its React-only rules turned off for Solid in `oxlint.config.ts`.

End-to-end tests use e2e; read .agents/skills/e2e/SKILL.md before writing or running one.
