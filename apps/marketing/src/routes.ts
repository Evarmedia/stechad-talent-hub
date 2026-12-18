// Every path the marketing site serves (/demo forwards to /hr/demo). the host's .htaccess (scripts/htaccess.mjs), scripts/preview.mjs
// and the dev server (vite.config.ts) send these to marketing.html; the test checks they agree. Anything else belongs to the app.
export const suitePaths = ['/', '/products', '/pricing', '/security', '/about', '/contact', '/demo', '/careers', '/terms', '/privacy', '/crm', '/finance', '/projects'];
export const hrPaths = ['/hr', '/hr/features', '/hr/features/:module', '/hr/pricing', '/hr/demo'];
export const isMarketingPath = (pathname: string) => {
  const path = pathname.replace(/(.)\/+$/, '$1');
  return suitePaths.includes(path) || path === '/hr' || /^\/hr\/(features(\/[a-z-]+)?|pricing|demo)$/.test(path);
};
