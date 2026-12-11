// Build-time hostnames, mirrored in apps/marketing/src/hosts.ts. Empty values keep the
// marketing site and the app on one origin, separated only by path.
const origin = (value: string | undefined) => {
  if (!value) return '';
  try { const url = new URL(value); return url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : ''; } catch { return ''; }
};
const env = import.meta.env as Record<string, string | undefined>;
export const marketingOrigin = () => origin(env.VITE_MARKETING_ORIGIN);
export const appOrigin = () => origin(env.VITE_APP_ORIGIN);
// The public site's home page; a full page load because it is a separate app.
export const siteHome = () => `${marketingOrigin()}/`;
// The app has its own host: send app pages that land on another host there.
export function appHostRedirect(location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>, app = appOrigin()) {
  return app && location.origin !== app ? `${app}${location.pathname}${location.search}${location.hash}` : null;
}
