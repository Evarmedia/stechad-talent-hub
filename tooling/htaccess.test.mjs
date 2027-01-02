import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { backendOriginFrom, htaccess, routeFor, securityHeaders } from '../scripts/htaccess.mjs';
import { pageHtml, siteOriginFrom, sitemap } from '../scripts/prerender.mjs';

const backend = 'https://api.example.test';
const files = new Set(['platform-admin.html', 'assets/customer-abc123.js', 'marketing/hr-people.png', 'favicon.ico']);
const isFile = (name) => files.has(name);
const route = (path, userAgent = 'Mozilla/5.0 (Macintosh) Chrome/131') => routeFor(path, { userAgent, isFile, backendOrigin: backend });

test('only link-preview bots asking for a talent page are sent to the backend, without the invite code mattering', () => {
  const id = '6f1c2b8e-1d2a-4c3b-9a8e-0f1e2d3c4b5a';
  for (const agent of ['facebookexternalhit/1.1', 'WhatsApp/2.23', 'Slackbot-LinkExpanding 1.0', 'LinkedInBot/1.0', 'Twitterbot/1.0']) {
    assert.deepEqual(route('/talent/kora', agent), { status: 302, location: `${backend}/talent/kora` }, agent);
    assert.deepEqual(route(`/talent/kora/jobs/${id}`, agent), { status: 302, location: `${backend}/talent/kora/jobs/${id}` }, agent);
    assert.deepEqual(route('/talent/kora/', agent), { status: 302, location: `${backend}/talent/kora` }, agent);
  }
  for (const agent of ['Mozilla/5.0 (Macintosh) Chrome/131', 'Mozilla/5.0 (compatible; Googlebot/2.1)']) assert.deepEqual(route('/talent/kora', agent), { file: '/index.html' }, agent);
  assert.deepEqual(route('/talent/kora/edit', 'WhatsApp/2.23'), { file: '/index.html' }, 'other talent paths stay in the app');
  assert.deepEqual(routeFor('/talent/kora', { userAgent: 'WhatsApp/2.23' }), { file: '/index.html' }, 'no backend origin, no preview redirect');
});

test('marketing pages, the landing redirect, real files and the app fallback', () => {
  for (const path of ['/', '/pricing', '/terms/', '/hr', '/hr/features/leave', '/hr/ai', '/hr/demo']) assert.deepEqual(route(path), { file: '/marketing.html' }, path);
  const built = { isFile: (name) => ['pages/index.html', 'pages/pricing.html', 'pages/hr.html', 'pages/hr/features/leave.html'].includes(name) };
  for (const [path, file] of [['/', 'index'], ['/pricing/', 'pricing'], ['/hr', 'hr'], ['/hr/features/leave', 'hr/features/leave'], ['/hr/ai', null]]) assert.deepEqual(routeFor(path, built), { file: file ? `/pages/${file}.html` : '/marketing.html' }, `${path} as written at build time`);
  assert.deepEqual(route('/landing'), { status: 301, location: '/hr' });
  for (const path of ['/platform-admin.html', '/assets/customer-abc123.js', '/marketing/hr-people.png']) assert.deepEqual(route(path), { file: path }, path);
  for (const path of ['/login', '/workspace', '/hr/admin', '/organization/billing', '/assets/missing.js']) assert.deepEqual(route(path), { file: '/index.html' }, path);
});

test('the backend origin comes from TALENT_PREVIEW_ORIGIN, else an absolute VITE_BACKEND_URL', () => {
  assert.equal(backendOriginFrom({ VITE_BACKEND_URL: 'https://api.stechad.com/api' }), 'https://api.stechad.com');
  assert.equal(backendOriginFrom({ TALENT_PREVIEW_ORIGIN: 'https://preview.example.test/x', VITE_BACKEND_URL: 'https://api.stechad.com/api' }), 'https://preview.example.test');
  assert.equal(backendOriginFrom({ VITE_BACKEND_URL: '/api' }), null);
  assert.equal(backendOriginFrom({}), null);
});

test('the generated .htaccess carries the same rules in order, ending with the app fallback', () => {
  const text = htaccess({ backendOrigin: backend });
  const order = ['RewriteRule ^landing/?$ /hr [R=301,L]', 'RewriteCond %{HTTP_USER_AGENT} (facebookexternalhit|', `RewriteRule ^talent/([^/]+)(/jobs/[^/]+)?/?$ ${backend}/talent/$1$2? [R=302,L]`, 'marketing.html [L]', 'RewriteCond %{REQUEST_FILENAME} -f', 'RewriteRule ^ /index.html [L]'];
  let at = -1;
  for (const line of order) { const next = text.indexOf(line, at + 1); assert.ok(next > at, `${line} in order`); at = next; }
  assert.match(text, /Header set Cache-Control "no-cache"/);
  const noCache = new RegExp(text.match(/<FilesMatch "([^"]+)">/)[1]);
  for (const name of ['index.html', 'platform-admin.html', 'sw.js', 'manifest.webmanifest']) assert.match(name, noCache, `${name} is revalidated`);
  for (const name of ['customer-abc123.js', 'not-sw.js', 'icon-192.png']) assert.doesNotMatch(name, noCache, `${name} can be cached`);
  assert.match(text, /AddType application\/manifest\+json \.webmanifest/);
  assert.match(text, /AddType font\/woff2 \.woff2/);
  assert.match(text, /<FilesMatch "\\\.woff2\$">\n    Header set Cache-Control "public, max-age=31536000, immutable"/);
  assert.match(text, /RewriteCond %\{DOCUMENT_ROOT\}\/pages\/\$1\.html -f\nRewriteRule \^\(products/);
  const off = htaccess({});
  assert.doesNotMatch(off, /HTTP_USER_AGENT|talent/); assert.match(off, /link previews are off/);
});

test('the host serves every path in the marketing site\'s own list from marketing.html', async () => {
  const source = await readFile(new URL('../apps/marketing/src/routes.ts', import.meta.url), 'utf8');
  const list = (name) => JSON.parse(source.match(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`))[1].replaceAll("'", '"'));
  const paths = [...list('suitePaths'), ...list('hrPaths')].map((path) => path.replace(':module', 'leave'));
  assert.ok(paths.length >= 15 && paths.includes('/hr/features/leave'));
  for (const path of paths) { assert.deepEqual(route(path), { file: '/marketing.html' }, path); assert.deepEqual(route(`${path}/`.replace('//', '/')), { file: '/marketing.html' }, `${path}/`); }
});

test('only our own scripts run, and the app may talk only to itself and its API', () => {
  const env = { VITE_BACKEND_URL: 'https://api.example.test/api', VITE_SOCKET_URL: 'https://live.example.test' };
  const policy = securityHeaders(env)['Content-Security-Policy'];
  assert.match(policy, /script-src 'self';/);
  assert.match(policy, /connect-src 'self' https:\/\/api\.example\.test https:\/\/live\.example\.test wss:\/\/api\.example\.test wss:\/\/live\.example\.test;/);
  assert.match(securityHeaders({ VITE_BACKEND_URL: '/api' })['Content-Security-Policy'], /connect-src 'self';/);
  for (const [name, value] of Object.entries(securityHeaders(env))) assert.ok(htaccess({ env }).includes(`Header always set ${name} "${value}"`), name);
});

test('each marketing page gets its own head and content, and full addresses only when the site address is known', async () => {
  const template = (await readFile(new URL('../apps/marketing/marketing.html', import.meta.url), 'utf8'));
  const page = { path: '/pricing', title: 'Pricing & "plans"', description: 'What it costs', body: '<h1>$& Pricing</h1>', listed: true };
  const html = pageHtml(template, page, 'https://example.test');
  assert.equal(html.match(/<title>/g).length, 1); assert.match(html, /<title>Pricing &amp; &quot;plans&quot;<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/example\.test\/pricing"/); assert.match(html, /og:image" content="https:\/\/example\.test\/marketing/);
  assert.ok(html.includes('<div id="root"><h1>$& Pricing</h1></div>'));
  assert.doesNotMatch(pageHtml(template, page, null), /canonical|og:url|og:image/);
  assert.throws(() => pageHtml('<div id="root"></div>', page, null), /page-head/);
  const map = sitemap('https://example.test', [page, { path: '/crm', listed: false }]);
  assert.match(map, /<loc>https:\/\/example\.test\/pricing<\/loc>/); assert.doesNotMatch(map, /crm/);
  assert.equal(siteOriginFrom({ VITE_MARKETING_ORIGIN: 'https://example.test/x' }), 'https://example.test');
  for (const value of ['http://example.test', 'example.test', '', undefined]) assert.equal(siteOriginFrom({ VITE_MARKETING_ORIGIN: value }), null);
});
