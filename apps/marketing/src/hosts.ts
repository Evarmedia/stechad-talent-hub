import { products } from './content/site';

// Build-time hostnames. Empty values keep everything on one origin with paths
// (for example stechad-hub.vercel.app/hr), which is how the site works until a
// custom domain is set.
export type HostConfig = { marketingOrigin: string; appOrigin: string; adminHost: string };
const origin = (value: string | undefined) => {
  if (!value) return '';
  try { const url = new URL(value); return url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : ''; } catch { return ''; }
};
export const hostConfig = (env: Record<string, string | undefined> = import.meta.env): HostConfig => ({
  marketingOrigin: origin(env.VITE_MARKETING_ORIGIN),
  appOrigin: origin(env.VITE_APP_ORIGIN),
  adminHost: (env.VITE_ADMIN_HOST || '').trim().toLowerCase(),
});

// Links into the signed-in app: absolute when the app has its own host.
export const appLink = (config: HostConfig, path: string) => `${config.appOrigin}${path}`;
export const siteLink = (config: HostConfig, path: string) => `${config.marketingOrigin}${path}`;

const productKeys = new Set(products.map((product) => product.key));
// Where this page load should go instead, or null to render it here.
export function hostRedirect(location: Pick<Location, 'host' | 'origin' | 'pathname' | 'search'>, config: HostConfig): string | null {
  const host = location.host.toLowerCase();
  if (config.adminHost && host === config.adminHost) return `${config.appOrigin}/platform-admin.html`;
  if (config.appOrigin && location.origin === config.appOrigin) {
    // The app host has no marketing pages: its root is the workspace.
    return location.pathname === '/' ? `${config.appOrigin}/workspace` : config.marketingOrigin ? `${config.marketingOrigin}${location.pathname}${location.search}` : null;
  }
  if (config.marketingOrigin && location.origin !== config.marketingOrigin) {
    const label = host.split('.')[0];
    // Product subdomains are aliases for their product site: hr.example.com/pricing → /hr/pricing.
    if (label === 'hr') return `${config.marketingOrigin}/hr${location.pathname === '/' ? '' : location.pathname}${location.search}`;
    if (productKeys.has(label as never)) return `${config.marketingOrigin}/${label}`;
  }
  return null;
}
