// The platform's permissions by page, as the server lists them.
export type Permission = { key: string; label: string; needs?: string[]; warning?: string };
export type Page = { page: string; permissions: Permission[] };

// A key with everything it can't work without, however many steps away.
function needed(all: Permission[], key: string, seen = new Set<string>()): Set<string> {
  if (!seen.has(key)) { seen.add(key); all.find(each => each.key === key)?.needs?.forEach(next => needed(all, next, seen)); }
  return seen;
}
// Ticking adds what the choice needs; unticking also drops the choices that need it.
export function toggle(pages: Page[], keys: string[], key: string, on: boolean) {
  const all = pages.flatMap(page => page.permissions);
  return on ? [...new Set([...keys, ...needed(all, key)])] : keys.filter(each => !needed(all, each).has(key));
}
