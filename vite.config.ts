import { defineConfig } from 'vite';
import { devtools } from '@tanstack/devtools-vite';
import tailwindcss from '@tailwindcss/vite';

import { tanstackStart } from '@tanstack/solid-start/plugin/vite';

import solidPlugin from 'vite-plugin-solid';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig(({ mode }) => {
  if (mode === 'live') {
    process.env.CLOUDFLARE_ENV ??= 'live';
  }
  return {
    resolve: { tsconfigPaths: true },
    optimizeDeps: { exclude: ['@ui-sdk/core'] },
    plugins: [
      devtools(),
      cloudflare({ viteEnvironment: { name: 'ssr' } }),
      tailwindcss(),
      tanstackStart(),
      solidPlugin({ ssr: true }),
    ],
  };
});
