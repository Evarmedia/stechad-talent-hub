import { personalBasePath } from '../hr/lib/permissions';

export const workspacePaths = ['/workspace', '/organization/products', '/organization/settings', '/organization/billing', '/settings'];
export const isWorkspacePath = (pathname: string) => workspacePaths.includes(pathname.replace(/\/$/, ''));
export const productDestination = (key: string, user: Parameters<typeof personalBasePath>[0]) => key === 'hr' ? personalBasePath(user) : null;
