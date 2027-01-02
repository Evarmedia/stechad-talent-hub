import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';
import { routeFor, securityHeaders } from './htaccess.mjs';
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const root = path.resolve('dist'), host = option('--host', 'localhost'), port = Number(option('--port', '4173'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
// The same headers as the host, except the one that would pin localhost to https.
const { 'Strict-Transport-Security': _https, ...headers } = securityHeaders(loadEnv('production', process.cwd(), ''));
createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    // The same routing as the host's generated .htaccess (link previews need the backend, so they're off here).
    const route = routeFor(url, { isFile: (name) => { try { return statSync(path.resolve(root, name)).isFile(); } catch { return false; } } });
    if (route.location) { res.writeHead(route.status, { Location: route.location }); return res.end(); }
    url = route.file;
    const filename = path.resolve(root, '.' + url);
    if (!filename.startsWith(root + path.sep)) { res.writeHead(404); return res.end(); }
    const content = await readFile(filename);
    res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(filename)] || 'application/octet-stream' }); res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, host, () => console.log(`Preview http://${host}:${port}`));
