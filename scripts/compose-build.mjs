import { mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { backendOriginFrom, htaccess } from './htaccess.mjs';
import { pageFile, pageHtml, renderPages, siteOriginFrom, sitemap } from './prerender.mjs';
const repository = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(repository, 'dist');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
async function copy(source, relative = '') {
  for (const entry of await readdir(path.join(source, relative), { withFileTypes: true })) {
    const name = path.join(relative, entry.name), target = path.join(output, name);
    if (entry.isDirectory()) { await mkdir(target, { recursive: true }); await copy(source, name); }
    else {
      const content = await readFile(path.join(source, name));
      let previous;
      try { previous = await readFile(target); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      if (previous && !previous.equals(content)) throw new Error(`Application build collision: ${name}`);
      await writeFile(target, content);
    }
  }
}
for (const app of ['customer', 'platform-admin', 'marketing']) {
  const source = path.join(repository, 'apps', app, 'dist');
  const cssFiles = (await readdir(path.join(source, 'assets'))).filter(name => name.endsWith('.css'));
  const css = (await Promise.all(cssFiles.map(name => readFile(path.join(source, 'assets', name), 'utf8')))).join('');
  for (const selector of ['.bg-primary{', '.items-center{', '.text-sm{', '.border-border{']) {
    if (!css.includes(selector)) throw new Error(`${app}: compiled shared utility styles are missing (${selector}); check content paths`);
  }
  await copy(source);
}
// Apache/LiteSpeed hosting (Hostinger) reads its routing from dist/.htaccess. The backend origin for link
// previews comes from the same environment the apps were built with (.env files, then the shell).
const mode = process.argv.includes('--mode') ? process.argv[process.argv.indexOf('--mode') + 1] : 'production';
const env = loadEnv(mode, repository, ''), origin = backendOriginFrom(env), site = siteOriginFrom(env);
await writeFile(path.join(output, '.htaccess'), htaccess({ backendOrigin: origin, env }));
const template = await readFile(path.join(output, 'marketing.html'), 'utf8'), pages = await renderPages(repository, mode);
for (const page of pages) {
  const file = path.join(output, pageFile(page.path));
  await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, pageHtml(template, page, site));
}
if (site) {
  await writeFile(path.join(output, 'sitemap.xml'), sitemap(site, pages));
  await writeFile(path.join(output, 'robots.txt'), `${(await readFile(path.join(output, 'robots.txt'), 'utf8')).trimEnd()}\n\nSitemap: ${site}/sitemap.xml\n`);
}
console.log(`Composed customer + platform-admin + marketing into dist; existing same-origin URLs preserved. Link previews: ${origin ? `${origin}/talent/*` : 'off (no absolute VITE_BACKEND_URL)'}.`);
console.log(`Wrote ${pages.length} marketing pages. Canonical addresses, share images and sitemap: ${site || 'off (set VITE_MARKETING_ORIGIN)'}.`);
