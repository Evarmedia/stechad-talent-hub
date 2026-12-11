import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const repository = fileURLToPath(new URL('..', import.meta.url));
const entries = { customer: 'index.html', 'platform-admin': 'platform-admin.html', marketing: 'marketing.html' } as const;
const ports = { customer: 8080, 'platform-admin': 8081, marketing: 8082 } as const;
export function applicationConfig(name: keyof typeof entries) {
  const root = path.join(repository, 'apps', name);
  return defineConfig({
    root,
    envDir: repository,
    publicDir: path.join(repository, 'public'),
    plugins: [react()],
    resolve: { dedupe: ['react', 'react-dom'], alias: { '@': path.join(root, 'src') } },
    css: { postcss: path.join(repository, 'postcss.config.js') },
    server: { host: '::', port: ports[name], fs: { allow: [repository] }, allowedHosts: ['stechad-talent-hub.onrender.com', 'stechad-talent-hub-ps0n.onrender.com'] },
    build: {
      outDir: path.join(root, 'dist'), emptyOutDir: true,
      rollupOptions: { input: path.join(root, entries[name]), output: { entryFileNames: `assets/${name}-[hash].js` } },
    },
  });
}
