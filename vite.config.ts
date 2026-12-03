import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { applicationConfig, repository } from './tooling/vite';

// One development origin, two application owners. Production builds are separate.
const config = applicationConfig('customer');
config.plugins = [...(config.plugins || []), {
  name: 'stechad-internal-entry',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url?.split('?')[0] !== '/platform-admin.html') return next();
      try {
        const filename = path.join(repository, 'apps/platform-admin/platform-admin.html');
        const html = (await readFile(filename, 'utf8')).replace('/src/main.tsx', `/@fs/${repository}/apps/platform-admin/src/main.tsx`);
        res.setHeader('Content-Type', 'text/html');
        res.end(await server.transformIndexHtml('/platform-admin.html', html));
      } catch (error) { next(error); }
    });
  },
}];
export default config;
