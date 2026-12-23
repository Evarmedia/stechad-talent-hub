import { useEffect } from 'react';

// Sets the tab title and description for the current page, and starts at the top (or at #section when the link names one).
export function usePage(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    const target = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (target) target.scrollIntoView(); else document.documentElement.scrollTop = 0;
  }, [title, description]);
}
