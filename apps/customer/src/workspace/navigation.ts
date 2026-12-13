import { personalBasePath } from '../hr/lib/permissions';

export const workspacePaths = ['/workspace', '/organization/products', '/organization/members', '/organization/settings', '/organization/billing', '/organization/talent-page', '/organization/talent-page/sign-ups', '/organization/talent-page/share', '/settings'];
// Product pages live under /organization/products/:key with optional /access or /subscription tabs.
export const productPath = /^\/organization\/products\/([a-z][a-z0-9_-]*)(?:\/(access|subscription))?$/;
export const isWorkspacePath = (pathname: string) => { const path = pathname.replace(/\/$/, ''); return workspacePaths.includes(path) || productPath.test(path); };
export const productDestination = (key: string, user: Parameters<typeof personalBasePath>[0]) => key === 'hr' ? personalBasePath(user) : null;
