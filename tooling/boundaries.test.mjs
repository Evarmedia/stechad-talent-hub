import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const workspaces = ['apps/customer', 'apps/platform-admin', 'apps/marketing', 'packages/ui', 'packages/platform-client'];
async function files(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await files(name));
    else if (/\.[jt]sx?$/.test(name)) result.push(name);
  }
  return result;
}
test('application and shared-package imports respect workspace ownership and declared dependencies', async () => {
  const violations = [];
  for (const workspace of workspaces) {
    const base = path.join(root, workspace), manifest = JSON.parse(await readFile(path.join(base, 'package.json'), 'utf8'));
    for (const filename of await files(path.join(base, 'src'))) {
      const source = await readFile(filename, 'utf8');
      // "from" as a whole word, so a field name like "pay_from" isn't read as an import.
      for (const match of source.matchAll(/(?:(?<![\w-])from\s*|import\s*\(|import\s+|vi.mock\s*\()\s*["']([^"']+)["']/g)) {
        const specifier = match[1];
        if (specifier.startsWith('.')) {
          if (!path.resolve(path.dirname(filename), specifier).startsWith(base + path.sep)) violations.push(`${path.relative(root, filename)} imports another workspace by path: ${specifier}`);
        } else {
          const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
          if (!filename.includes('.test.') && !manifest.dependencies?.[name] && !manifest.peerDependencies?.[name]) violations.push(`${path.relative(root, filename)} lacks declared dependency ${name}`);
        }
      }
    }
    for (const target of Object.values(manifest.exports || {})) assert.ok((await readFile(path.join(base, target))).length, `${workspace}: missing export ${target}`);
    if (workspace === 'packages/platform-client') assert.ok(!Object.keys(manifest.dependencies).some(name => name.startsWith('@stechad/')), 'identity transport cannot depend on UI or product implementations');
    assert.ok(!['@stechad/customer', '@stechad/platform-admin', '@stechad/marketing'].some((name) => manifest.dependencies?.[name]), 'apps are terminal consumers');
    if (workspace === 'apps/marketing') assert.ok(!manifest.dependencies['@stechad/platform-client'], 'the public site carries no identity or API client');
  }
  assert.deepEqual(violations, []);
});
test('customer shell leaves HR routes and private providers inside the HR module', async () => {
  const shell = await readFile(path.join(root, 'apps/customer/src/App.tsx'), 'utf8');
  assert.ok(shell.includes("import('./hr/HRApplication')"));
  assert.ok(!/\b(DataProvider|ChatProvider|AdminIndex|StaffDashboard)\b/.test(shell));
  const hr = await readFile(path.join(root, 'apps/customer/src/hr/HRApplication.tsx'), 'utf8');
  assert.ok(hr.includes('<DataProvider><ChatProvider>') && hr.includes('path="/admin"'));
});
test('one canonical design document is required by agent and UI configuration', async () => {
  const agents = await readFile(path.join(root, 'AGENTS.md'), 'utf8');
  assert.match(agents, /Before .*design.*read.*DESIGN\.md/i);
  assert.equal(JSON.parse(await readFile(path.join(root, 'premium-ui.json'), 'utf8')).canonicalMap, 'DESIGN.md');
  for (const obsolete of ['UX-CONTRACT.md', 'design-qa.md']) await assert.rejects(readFile(path.join(root, obsolete)), { code: 'ENOENT' });
});
