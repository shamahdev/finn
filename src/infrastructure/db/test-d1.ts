import { readFileSync, readdirSync } from 'node:fs';

import { getPlatformProxy } from 'wrangler';

const migrationFiles = readdirSync('drizzle')
  .filter((file) => file.endsWith('.sql'))
  .sort((a, b) => a.localeCompare(b));

// A throwaway local D1 for tests.
export const openTestD1 = async () => {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    persist: false,
    remoteBindings: false,
  });
  const d1 = proxy.env.DB;
  const migrate = (files: ReadonlyArray<string>) =>
    d1.batch(
      files
        .flatMap((file) =>
          readFileSync(`drizzle/${file}`, 'utf8').split('--> statement-breakpoint'),
        )
        .map((statement) => d1.prepare(statement)),
    );
  return { d1, migrationFiles, migrate, close: () => proxy.dispose() };
};
