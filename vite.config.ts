import { vize } from '@vizejs/vite-plugin';
import { defineConfig } from 'vite';
import { voidPlugin } from 'void';

export default defineConfig({
  plugins: [vize(), voidPlugin()],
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
