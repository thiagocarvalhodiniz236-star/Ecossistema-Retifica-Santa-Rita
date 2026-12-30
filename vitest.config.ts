import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: 'unidade', include: ['src/**/*.test.ts'] } },
      { resolve: { alias }, test: { name: 'banco', include: ['tests/banco/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 } },
    ],
  },
});
