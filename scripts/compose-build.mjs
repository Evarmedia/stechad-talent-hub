import { mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { backendOriginFrom, htaccess } from './htaccess.mjs';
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
const origin = backendOriginFrom(loadEnv(mode, repository, ''));
await writeFile(path.join(output, '.htaccess'), htaccess({ backendOrigin: origin }));
console.log(`Composed customer + platform-admin + marketing into dist; existing same-origin URLs preserved. Link previews: ${origin ? `${origin}/talent/*` : 'off (no absolute VITE_BACKEND_URL)'}.`);
