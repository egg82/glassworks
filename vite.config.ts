import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2024', rolldownOptions: { input: ['index.html', 'bench.html', 'cracks.html'] } },
  test: { include: ['gates/**/*.test.ts', 'bot/**/*.test.ts'] },
});
