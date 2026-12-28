[package]
name = "finn"
edition = "v0.13.3"
version = "0.1.0"

[dependencies]
ael = { path = ".gen/ael" }
packs = { path = ".gen/packs" }

[ael]
# Repository-relative globs excluded from source indexing.
ignore = [
    "drizzle.config.ts",
    "e2e.config.ts",
    "oxlint.config.ts",
    "vite.config.ts",
    "vitest.config.ts",
    "worker-configuration.d.ts",
    "src/routeTree.gen.ts",
]
