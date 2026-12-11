import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { applicationConfig, repository } from './tooling/vite';

// One development origin, three application owners. Production builds are separate;
// vercel.json mirrors these path rules.
const marketingPaths = new Set(['/', '/hr', '/careers', '/crm', '/finance', '/projects', '/marketing.html']);
const entryFor = (pathname: string) => pathname === '/platform-admin.html' ? 'platform-admin' : marketingPaths.has(pathname.replace(/(.)\/$/, '$1')) ? 'marketing' : null;
const config = applicationConfig('customer');
config.plugins = [...(config.plugins || []), {
  name: 'stechad-secondary-entries',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const pathname = req.url?.split('?')[0] || '';
      if (pathname === '/landing') { res.statusCode = 301; res.setHeader('Location', '/hr'); res.end(); return; }
      const app = entryFor(pathname);
      if (!app) return next();
      try {
        const page = app === 'marketing' ? 'marketing.html' : 'platform-admin.html';
        const filename = path.join(repository, 'apps', app, page);
        const html = (await readFile(filename, 'utf8')).replace('/src/main.tsx', `/@fs/${repository}/apps/${app}/src/main.tsx`);
        res.setHeader('Content-Type', 'text/html');
        res.end(await server.transformIndexHtml(`/${page}`, html));
      } catch (error) { next(error); }
    });
  },
}];
export default config;
