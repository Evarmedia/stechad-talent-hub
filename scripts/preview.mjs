import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const root = path.resolve('dist'), host = option('--host', 'localhost'), port = Number(option('--port', '4173'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.json': 'application/json' };
createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    // Mirrors vercel.json: public pages, the /landing redirect, then the app.
    if (url === '/landing') { res.writeHead(301, { Location: '/hr' }); return res.end(); }
    if (/^\/(|products|pricing|security|about|contact|demo|careers|terms|privacy|crm|finance|projects|hr|hr\/(features|features\/[a-z-]+|pricing|demo))$/.test(url.replace(/(.)\/$/, '$1'))) url = '/marketing.html';
    else if (!path.extname(url)) url = '/index.html';
    const filename = path.resolve(root, '.' + url);
    if (!filename.startsWith(root + path.sep)) { res.writeHead(404); return res.end(); }
    const content = await readFile(filename);
    res.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream' }); res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, host, () => console.log(`Preview http://${host}:${port}`));
