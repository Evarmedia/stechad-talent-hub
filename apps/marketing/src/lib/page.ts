import { useEffect } from 'react';
import { hostConfig } from '../hosts';

export type PageHead = { title: string; description: string; noindex: boolean };
// What the page rendered last asked for: scripts/prerender.mjs reads it, since effects don't run there.
let head: PageHead | null = null;
export const renderedHead = () => head;

// The one address search engines should list, whichever host, slash or campaign link someone came by.
export const canonicalUrl = (pathname: string) => `${hostConfig().marketingOrigin || window.location.origin}${pathname.replace(/(.)\/+$/, '$1')}`;

function setTag(tag: 'meta' | 'link', key: string, name: string, value: string | null) {
  const attribute = tag === 'meta' ? 'content' : 'href';
  let element = document.head.querySelector(`${tag}[${key}="${name}"]`);
  if (value === null) { element?.remove(); return; }
  if (!element) { element = document.createElement(tag); element.setAttribute(key, name); document.head.appendChild(element); }
  element.setAttribute(attribute, value);
}

// Sets the tab title and what search engines and shared links show for the current page, and starts at the top
// (or at #section when the link names one).
export function usePage(title: string, description: string, { noindex = false } = {}) {
  head = { title, description, noindex };
  useEffect(() => {
    const url = canonicalUrl(window.location.pathname);
    document.title = title;
    setTag('meta', 'name', 'description', description);
    setTag('meta', 'name', 'robots', noindex ? 'noindex' : null);
    setTag('link', 'rel', 'canonical', noindex ? null : url);
    setTag('meta', 'property', 'og:title', title);
    setTag('meta', 'property', 'og:description', description);
    setTag('meta', 'property', 'og:url', url);
    const target = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (target) target.scrollIntoView(); else document.documentElement.scrollTop = 0;
  }, [title, description, noindex]);
}
