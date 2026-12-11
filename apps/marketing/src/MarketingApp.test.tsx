import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import MarketingApp from './MarketingApp';
import { pageFor } from './routes';
import { hostConfig, hostRedirect } from './hosts';

const paths = hostConfig({});
const hosted = hostConfig({ VITE_MARKETING_ORIGIN: 'https://stechad.com', VITE_APP_ORIGIN: 'https://app.stechad.com', VITE_ADMIN_HOST: 'admin.stechad.com' });
const at = (url: string) => { const value = new URL(url); return { host: value.host, origin: value.origin, pathname: value.pathname, search: value.search }; };

it('routes the suite, product and careers pages', () => {
  expect(['/', '/hr', '/hr/', '/careers', '/crm', '/finance', '/projects', '/landing'].map(pageFor)).toEqual(['suite', 'hr', 'hr', 'careers', 'crm', 'finance', 'projects', 'missing']);
});

it('the suite page offers HR and shows the other products as coming soon without links', () => {
  render(<MarketingApp pathname="/" config={paths} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('One account');
  const products = screen.getByRole('region', { name: 'Products' });
  expect(within(products).getByRole('link', { name: /HR/ })).toHaveAttribute('href', '/hr');
  expect(within(products).getAllByText('Coming soon')).toHaveLength(3);
  expect(within(products).getAllByRole('link')).toHaveLength(1);
});

it('the HR page sends people into the HR sign-up and sign-in flows', () => {
  render(<MarketingApp pathname="/hr" config={hosted} />);
  expect(document.title).toContain('STECHAD HR');
  for (const link of screen.getAllByRole('link', { name: /Start free|Create your free account/ })) expect(link).toHaveAttribute('href', 'https://app.stechad.com/get-started?product=hr');
  expect(screen.getAllByRole('link', { name: 'Sign in' }).map((link) => link.getAttribute('href'))).toContain('https://app.stechad.com/login?product=hr');
  expect(screen.getByRole('img', { name: /3 of 5 seats assigned/ })).toHaveAttribute('src', '/marketing/hr-workspace.png');
});

afterEach(() => vi.unstubAllGlobals());

it('careers keeps the talent sign-up and lists public jobs', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ success: true, data: { jobs: [{ jobs_id: 'j1', title: 'Network engineer', location: 'Lagos', employment_type: 'full_time', remote: true }] } }), { status: 200 }));
  vi.stubGlobal('fetch', fetch);
  render(<MarketingApp pathname="/careers" config={paths} />);
  expect(screen.getByRole('link', { name: 'Join as talent' })).toHaveAttribute('href', '/talent-signup');
  expect(await screen.findByText('Network engineer')).toBeInTheDocument();
  expect(screen.getByText('Lagos · full time · Remote')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/jobs\?limit=6$/), expect.anything());
});

it('careers explains when jobs cannot load', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
  render(<MarketingApp pathname="/careers" config={paths} />);
  expect(await screen.findByText(/Open jobs can't be shown right now/)).toBeInTheDocument();
});

it('redirects hosts only when hostnames are configured', () => {
  expect(hostRedirect(at('https://stechad-hub.vercel.app/'), paths)).toBeNull();
  expect(hostRedirect(at('https://hr.stechad.com/'), hosted)).toBe('https://stechad.com/hr');
  expect(hostRedirect(at('https://app.stechad.com/'), hosted)).toBe('https://app.stechad.com/workspace');
  expect(hostRedirect(at('https://app.stechad.com/hr'), hosted)).toBe('https://stechad.com/hr');
  expect(hostRedirect(at('https://admin.stechad.com/'), hosted)).toBe('https://app.stechad.com/platform-admin.html');
  expect(hostRedirect(at('https://stechad.com/hr'), hosted)).toBeNull();
  expect(hostConfig({ VITE_APP_ORIGIN: 'http://evil.example' }).appOrigin).toBe('');
});
