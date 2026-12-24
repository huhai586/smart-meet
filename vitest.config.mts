import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    // Both ~/x and ~x, as in tsconfig
    alias: [{ find: /^~\/?/, replacement: fileURLToPath(new URL('./', import.meta.url)) }],
  },
  test: {
    environment: 'node',
    include: ['**/*.{test,spec}.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'background/**/*.ts',
        'hooks/**/*.ts',
        'shared/**/*.ts',
        'utils/**/*.ts',
      ],
      exclude: [
        '**/*.d.ts',
        '**/*.test.ts',
        'utils/i18n/**',
      ],
    },
  },
});
