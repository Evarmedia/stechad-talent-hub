import { expect, it } from 'vitest';
import { takeGoogleDestination } from '@/services/identityAuth';
it('restores a same-origin intended destination once, then defaults to workspace', () => {
  sessionStorage.setItem('stechad_google_destination', '/admin/projects?status=active');
  expect(takeGoogleDestination()).toBe('/admin/projects?status=active');
  expect(takeGoogleDestination()).toBe('/workspace');
});
it.each(['//example.com', '/\\example.com', 'https://example.com', '/\n/example.com'])('rejects an external or ambiguous OAuth destination %s', value => {
  sessionStorage.setItem('stechad_google_destination', value);
  expect(takeGoogleDestination()).toBe('/workspace');
});
