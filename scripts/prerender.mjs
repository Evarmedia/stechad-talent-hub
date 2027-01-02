// Search engine and link preview files for the marketing site, written by compose-build.mjs:
// dist/pages/<path>.html (served by the rules in htaccess.mjs), sitemap.xml and the sitemap line in robots.txt.
// Canonical addresses, share images and the sitemap need a full address, so they wait for VITE_MARKETING_ORIGIN.
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SHARE_IMAGE = '/marketing/hr-workspace.png';
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function siteOriginFrom(env = {}) {
  try { const url = new URL(env.VITE_MARKETING_ORIGIN); return url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname) ? url.origin : null; } catch { return null; }
}
export const pageFile = (pathname) => `pages${pathname === '/' ? '/index' : pathname}.html`;

// The built marketing.html with this page's own head (between its two page-head comments) and content.
export function pageHtml(template, page, origin) {
  const meta = (key, name, content) => `<meta ${key}="${name}" content="${escape(content)}" />`;
  const head = [
    `<title>${escape(page.title)}</title>`, meta('name', 'description', page.description),
    meta('property', 'og:type', 'website'), meta('property', 'og:site_name', 'STECHAD'), meta('property', 'og:title', page.title), meta('property', 'og:description', page.description),
    ...(origin ? [
      `<link rel="canonical" href="${origin}${page.path}" />`, meta('property', 'og:url', `${origin}${page.path}`),
      meta('property', 'og:image', `${origin}${SHARE_IMAGE}`), meta('property', 'og:image:alt', 'The STECHAD HR workspace'), meta('name', 'twitter:card', 'summary_large_image'),
    ] : []),
    ...(origin && page.path === '/' ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'STECHAD', url: `${origin}/`, logo: `${origin}/stechad-logo.png` })}</script>`] : []),
  ];
  const block = /<!-- page-head -->[\s\S]*<!-- \/page-head -->/, root = '<div id="root"></div>';
  if (!block.test(template) || !template.includes(root)) throw new Error('marketing.html has no page-head comments or empty root');
  return template.replace(block, () => head.join('\n    ')).replace(root, () => `<div id="root">${page.body}</div>`);
}
export const sitemap = (origin, pages) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((page) => page.listed).map((page) => `  <url><loc>${escape(origin + page.path)}</loc></url>\n`).join('')}</urlset>\n`;

// Renders the real pages from a server build with the same settings, so images get the browser build's file names.
export async function renderPages(repository, mode) {
  const { build } = await import('vite');
  const root = path.join(repository, 'apps/marketing'), outDir = path.join(root, 'dist-ssr');
  await build({ configFile: path.join(root, 'vite.config.ts'), mode, logLevel: 'warn', build: { ssr: 'src/prerender.tsx', outDir, copyPublicDir: false, rollupOptions: { input: 'src/prerender.tsx', output: { entryFileNames: 'prerender.mjs' } } } });
  try { return (await import(pathToFileURL(path.join(outDir, 'prerender.mjs')).href)).prerender(); } finally { await rm(outDir, { recursive: true, force: true }); }
}
