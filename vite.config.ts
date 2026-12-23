import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative, so the build runs from any folder or sub-path.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  server: { port: 5199, strictPort: true },
  test: { environment: 'node', testTimeout: 180_000 },
});
