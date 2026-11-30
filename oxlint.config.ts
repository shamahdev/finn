import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

// The preset targets React. These rules encode React semantics (className,
// keys, hooks, the React Compiler) that do not apply to Solid.
const reactOnlyRules = [
  'react/display-name',
  'react/error-boundaries',
  'react/exhaustive-deps',
  'react/globals',
  'react/immutability',
  'react/incompatible-library',
  'react/jsx-key',
  'react/no-children-prop',
  'react/no-unknown-property',
  'react/preserve-manual-memoization',
  'react/purity',
  'react/refs',
  'react/rules-of-hooks',
  'react/set-state-in-effect',
  'react/set-state-in-render',
  'react/static-components',
  'react/unsupported-syntax',
  'react/use-memo',
];

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    'src/routeTree.gen.ts',
    'worker-configuration.d.ts',
  ],
  rules: Object.fromEntries(reactOnlyRules.map((rule) => [rule, 'off'])),
  overrides: [
    {
      // TanStack Router redirects by throwing the object `redirect()` returns.
      files: ['src/routes/**'],
      rules: { 'typescript/only-throw-error': 'off' },
    },
  ],
});
