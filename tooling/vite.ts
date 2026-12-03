import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const repository = fileURLToPath(new URL('..', import.meta.url));
export function applicationConfig(name: 'customer' | 'platform-admin') {
  const root = path.join(repository, 'apps', name);
  return defineConfig({
    root,
    envDir: repository,
    publicDir: path.join(repository, 'public'),
    plugins: [react()],
    resolve: { dedupe: ['react', 'react-dom'], alias: { '@': path.join(root, 'src') } },
    css: { postcss: path.join(repository, 'postcss.config.js') },
    server: { host: '::', port: name === 'customer' ? 8080 : 8081, fs: { allow: [repository] }, allowedHosts: ['stechad-talent-hub.onrender.com', 'stechad-talent-hub-ps0n.onrender.com'] },
    build: {
      outDir: path.join(root, 'dist'), emptyOutDir: true,
      rollupOptions: { input: path.join(root, name === 'customer' ? 'index.html' : 'platform-admin.html'), output: { entryFileNames: `assets/${name}-[hash].js` } },
    },
  });
}
