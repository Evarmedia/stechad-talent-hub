// Link previews for public talent pages. Chat apps and social sites don't run JavaScript, so they get a
// small page carrying the title, description and image; people and search engines get the app as usual.
const DEFAULT_DESCRIPTION = 'Join this organization\'s talent pool on STECHAD.';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Markdown links, emphasis and extra spaces removed, cut to a preview's length.
export const plain = (text = '') => String(text).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(?:#+|>+)\s*/gm, '').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
const absolute = (value, base) => { try { return value ? new URL(value, base).href : null; } catch { return null; } };

// What the preview says, from the same public API the page itself reads.
export function previewFor({ page, job, pageUrl, apiOrigin }) {
  if (!page) return { status: 404, title: 'Page not available | STECHAD', description: 'This talent page isn\'t available.', url: pageUrl, image: null, noindex: true };
  const name = page.organization.name;
  const hero = page.content.sections.find((section) => section.type === 'hero');
  const image = absolute(hero?.image_url, apiOrigin) || absolute(page.content.logo_url, apiOrigin);
  if (job) return { status: 200, title: `${job.title} · ${name}`, description: plain(job.description) || `${name} is hiring. Join their talent pool to apply.`, url: pageUrl, image, noindex: page.hide_from_search };
  return { status: 200, title: `Join ${name}'s talent pool`, description: plain(hero?.body) || plain(hero?.title) || DEFAULT_DESCRIPTION, url: pageUrl, image, noindex: page.hide_from_search };
}

export function previewHtml(preview) {
  const meta = (attribute, key, value) => (value ? `<meta ${attribute}="${key}" content="${escape(value)}">` : '');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>${escape(preview.title)}</title>
${meta('name', 'description', preview.description)}
${preview.noindex ? '<meta name="robots" content="noindex">' : ''}
${meta('property', 'og:type', 'website')}${meta('property', 'og:site_name', 'STECHAD')}
${meta('property', 'og:title', preview.title)}${meta('property', 'og:description', preview.description)}
${meta('property', 'og:url', preview.url)}${meta('property', 'og:image', preview.image)}
${meta('name', 'twitter:card', preview.image ? 'summary_large_image' : 'summary')}
${meta('name', 'twitter:title', preview.title)}${meta('name', 'twitter:description', preview.description)}${meta('name', 'twitter:image', preview.image)}
<link rel="canonical" href="${escape(preview.url)}">
</head><body><h1>${escape(preview.title)}</h1><p>${escape(preview.description)}</p><p><a href="${escape(preview.url)}">Open the page</a></p></body></html>`;
}

// The backend base the app itself uses (VITE_BACKEND_URL, which ends in /api).
export function apiBase(env) {
  const value = env.TALENT_PREVIEW_API_URL || env.VITE_BACKEND_URL || '';
  try { const url = new URL(value); return { base: url.href.replace(/\/$/, ''), origin: url.origin }; } catch { return null; }
}

export async function handle(request, env, fetcher = fetch) {
  const incoming = new URL(request.url);
  const slug = incoming.searchParams.get('slug') || '';
  const jobId = incoming.searchParams.get('job');
  if (!SLUG.test(slug) || slug.length > 100 || (jobId !== null && !ID.test(jobId))) return respond(previewFor({ page: null, pageUrl: `${incoming.origin}/` }), 60);
  // The shared link without its query, so a personal invite code never becomes the canonical address.
  const pageUrl = `${incoming.origin}/talent/${slug}${jobId ? `/jobs/${jobId}` : ''}`;
  const api = apiBase(env);
  const get = async (path) => {
    if (!api) throw new Error('No backend address');
    const response = await fetcher(`${api.base}/public/talent-pages/${path}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(2500) });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Backend answered ${response.status}`);
    return (await response.json()).data;
  };
  try {
    const page = await get(slug);
    const job = page && jobId ? (await get(`${slug}/jobs/${jobId}`))?.job ?? null : null;
    return respond(previewFor({ page, job, pageUrl, apiOrigin: api.origin }), 300);
  } catch {
    // The backend is slow or down: a plain preview now, and a fresh try soon.
    return respond({ status: 200, title: 'Talent pool | STECHAD', description: DEFAULT_DESCRIPTION, url: pageUrl, image: null, noindex: false }, 30);
  }
}
const respond = (preview, seconds) => new Response(previewHtml(preview), { status: preview.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${seconds}, s-maxage=${seconds}, stale-while-revalidate=600`, 'x-robots-tag': preview.noindex ? 'noindex' : 'all' } });
