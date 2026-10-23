import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // Same JSX handling as Next.js (no React import needed in components)
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      '@': path.resolve(__dirname),
      // Real module throws outside a React Server Component bundle
      'server-only': path.resolve(__dirname, 'lib/processors/__tests__/stubs/empty.ts'),
    },
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', '.next/**'],
  },
});
