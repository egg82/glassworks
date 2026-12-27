import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2024' },
  test: { include: ['gates/**/*.test.ts', 'bot/**/*.test.ts'] },
});
