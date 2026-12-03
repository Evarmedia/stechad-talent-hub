import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
export const workspaceTests = (directory = '{apps,packages}/*') => defineConfig({
  root, plugins: [react()], resolve: { dedupe: ['react', 'react-dom'] },
  test: { environment: 'jsdom', setupFiles: ['tooling/test-setup.ts'], include: [`${directory}/src/**/*.test.{ts,tsx}`], maxWorkers: 1, minWorkers: 1 },
});
