import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { handle, plain } from '../api/_talent-preview.js';

const env = { VITE_BACKEND_URL: 'https://backend.example.test/api' };
const page = { organization: { name: 'Kora & Co', slug: 'kora' }, hide_from_search: false, content: { logo_url: '/api/public/talent-pages/kora/media/logo', sections: [{ type: 'hero', title: 'Work with Kora', body: 'We build **apps** in [Lagos](https://x.test).', image_url: '/api/public/talent-pages/kora/media/hero' }] } };
const job = { job: { title: 'Site engineer', description: 'Build <bridges>.' } };
function backend(routes) {
  const calls = [];
  const fetcher = async (url) => { calls.push(url); const body = routes[new URL(url).pathname]; return body === undefined ? new Response('{}', { status: 404 }) : body === 'down' ? new Response('', { status: 503 }) : Response.json({ success: true, data: body }); };
  return { calls, fetcher };
}
const call = (path, routes) => { const b = backend(routes); return handle(new Request(`https://hub.example.test${path}`), env, b.fetcher).then(async (res) => ({ res, html: await res.text(), calls: b.calls })); };

test('a talent page preview carries its title, hero text and image, and drops any invite code from the address', async () => {
  const { res, html, calls } = await call('/api/talent-preview?slug=kora&invite=secret-code', { '/api/public/talent-pages/kora': page });
  assert.equal(res.status, 200);
  assert.deepEqual(calls, ['https://backend.example.test/api/public/talent-pages/kora']);
  assert.match(html, /<title>Join Kora &amp; Co&#39;s talent pool<\/title>/);
  assert.match(html, /property="og:description" content="We build apps in Lagos\."/);
  assert.match(html, /property="og:image" content="https:\/\/backend\.example\.test\/api\/public\/talent-pages\/kora\/media\/hero"/);
  assert.match(html, /property="og:url" content="https:\/\/hub\.example\.test\/talent\/kora"/);
  assert.match(html, /twitter:card" content="summary_large_image"/);
  assert.doesNotMatch(html, /secret-code|noindex/);
  assert.match(res.headers.get('cache-control'), /s-maxage=300/);
});

test('a job preview names the role; hidden pages ask not to be indexed; missing pages are 404', async () => {
  const id = '6f1c2b8e-1d2a-4c3b-9a8e-0f1e2d3c4b5a';
  const { html } = await call(`/api/talent-preview?slug=kora&job=${id}`, { '/api/public/talent-pages/kora': { ...page, hide_from_search: true }, [`/api/public/talent-pages/kora/jobs/${id}`]: job });
  assert.match(html, /<title>Site engineer · Kora &amp; Co<\/title>/);
  assert.match(html, /content="Build &lt;bridges&gt;\."/);
  assert.match(html, /name="robots" content="noindex"/);
  assert.equal((await call('/api/talent-preview?slug=gone', {})).res.status, 404);
  const refused = await call('/api/talent-preview?slug=../admin', {});
  assert.equal(refused.res.status, 404); assert.deepEqual(refused.calls, [], 'a bad slug never reaches the backend');
});

test('when the backend is down the preview is plain and cached briefly', async () => {
  const { res, html } = await call('/api/talent-preview?slug=kora', { '/api/public/talent-pages/kora': 'down' });
  assert.equal(res.status, 200); assert.match(html, /<title>Talent pool \| STECHAD<\/title>/); assert.match(res.headers.get('cache-control'), /s-maxage=30\b/);
  assert.equal(plain('a'.repeat(300)).length, 200);
});

test('only link-preview bots are sent to the preview, before the app fallback', async () => {
  const { rewrites } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const index = rewrites.findIndex((rule) => rule.destination.startsWith('/api/talent-preview'));
  assert.ok(index >= 0 && index < rewrites.findIndex((rule) => rule.source === '/(.*)'));
  const pattern = new RegExp(rewrites[index].has[0].value);
  for (const agent of ['facebookexternalhit/1.1', 'WhatsApp/2.23', 'Slackbot-LinkExpanding 1.0', 'LinkedInBot/1.0', 'Twitterbot/1.0']) assert.ok(pattern.test(agent), agent);
  for (const agent of ['Mozilla/5.0 (Macintosh) Chrome/131', 'Mozilla/5.0 (compatible; Googlebot/2.1)']) assert.equal(pattern.test(agent), false, agent);
});
