import { existsSync } from 'node:fs';
import { vize } from '@vizejs/vite-plugin';
import { defineConfig } from 'vite';
import { voidPlugin } from 'void';

export default defineConfig({
  plugins: [vize(), voidPlugin()],
  define: {
    'import.meta.env.VITE_CAMINO_PUBLIC_URL': JSON.stringify(
      existsSync(new URL('./public/camino/index.html', import.meta.url)) ? '/camino/' : '',
    ),
  },
  vue: {
    formatter: {
      singleQuote: true,
      printWidth: 120,
      sortBlocks: false,
      sortAttributes: false,
      sortImports: false,
      ignorePatterns: [
        'package-lock.json',
        'void.lock.json',
        'public/**',
        'dist/**',
        '.void/**',
        '.cloudflare/**',
        'node_modules/**',
      ],
    },
    linter: {
      rules: {
        // `store` is a shared state object passed as a prop; mutating its
        // nested refs is the intended pattern, not prop mutation.
        'vue/no-mutating-props': 'off',
      },
    },
  },
});
