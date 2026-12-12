import { useEffect } from 'react';

// Sets the tab title and description for the current page.
export function usePage(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.documentElement.scrollTop = 0;
  }, [title, description]);
}
