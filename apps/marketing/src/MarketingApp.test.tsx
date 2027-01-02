import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import MarketingApp from './MarketingApp';
import { isMarketingPath } from './routes';
import { hostConfig, hostRedirect } from './hosts';

const paths = hostConfig({});
const hosted = hostConfig({ VITE_MARKETING_ORIGIN: 'https://stechad.com', VITE_APP_ORIGIN: 'https://app.stechad.com', VITE_ADMIN_HOST: 'admin.stechad.com' });
const at = (url: string) => { const value = new URL(url); return { host: value.host, origin: value.origin, pathname: value.pathname, search: value.search }; };
const feature = (enabled = true, included_units: number | null = null, hard_limit: number | null = null, unit_amount_minor = 0) => ({ enabled, included_units, hard_limit, unit_amount_minor });
const free = { plan_id: 'free-1', product_key: 'hr', plan_key: 'free', version: 1, name: 'HR Free', currency: 'NGN', base_amount_minor: 0, seat_amount_minor: 0, included_seats: 5, max_seats: 5, trial_days: 14, features: { 'hr.core': feature(), 'hr.recruitment': feature() } };
const standard = { plan_id: 'st-2', product_key: 'hr', plan_key: 'st', version: 2, name: 'Standard', currency: 'NGN', base_amount_minor: 300000, seat_amount_minor: 50000, included_seats: 7, max_seats: 10, trial_days: 7, features: { 'hr.core': feature(), 'hr.recruitment': feature(true, 5, 10, 10000) } };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

it('recognises exactly the marketing paths (tooling/htaccess.test.mjs checks the host serves the same list)', () => {
  const marketing = ['/', '/products', '/demo', '/terms/', '/pricing', '/security', '/about', '/contact', '/careers', '/terms', '/privacy', '/crm', '/hr', '/hr/features', '/hr/features/leave', '/hr/ai', '/hr/pricing', '/hr/demo'];
  const app = ['/login', '/get-started', '/workspace', '/organization/billing', '/hr/admin', '/dashboard/staff'];
  for (const path of marketing) expect(isMarketingPath(path), path).toBe(true);
  for (const path of app) expect(isMarketingPath(path), path).toBe(false);
});

it('the suite home offers HR and shows the other products as coming soon', () => {
  render(<MarketingApp pathname="/" config={paths} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('one product at a time');
  const products = screen.getByRole('region', { name: 'Products' });
  expect(within(products).getByRole('link', { name: /Explore STECHAD HR/ })).toHaveAttribute('href', '/hr');
  expect(within(products).getAllByText('Coming soon')).toHaveLength(3);
});

it('the HR site has its own header and sends people to sign-up, sign-in and the demo form', () => {
  render(<MarketingApp pathname="/hr" config={hosted} />);
  expect(document.title).toContain('STECHAD HR');
  const header = screen.getByRole('navigation', { name: 'STECHAD HR' });
  expect(within(header).getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/hr/pricing');
  for (const link of screen.getAllByRole('link', { name: /^Start free/ })) expect(link).toHaveAttribute('href', 'https://app.stechad.com/get-started?product=hr');
  expect(screen.getAllByRole('link', { name: 'Sign in' }).map((link) => link.getAttribute('href'))).toContain('https://app.stechad.com/login?product=hr');
  expect(screen.getAllByRole('link', { name: /Request a demo/ })[0]).toHaveAttribute('href', '/hr/demo');
});

it('the module explorer changes module only when chosen, by click or arrow keys', () => {
  render(<MarketingApp pathname="/hr" config={paths} />);
  const tabs = screen.getByRole('tablist', { name: 'HR modules' });
  expect(within(tabs).getByRole('tab', { name: /People/ })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(within(tabs).getByRole('tab', { name: /Leave/ }));
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Leave requests approved in one step.');
  fireEvent.keyDown(within(tabs).getByRole('tab', { name: /Leave/ }), { key: 'ArrowDown' });
  expect(within(tabs).getByRole('tab', { name: /Expenses/ })).toHaveAttribute('aria-selected', 'true');
});

it('the HR home links each kind of AI help to its part of the AI page, and the AI page shows all four with how records are handled', () => {
  const { unmount } = render(<MarketingApp pathname="/hr" config={paths} />);
  const ai = screen.getByRole('region', { name: 'AI that does the busywork and waits for your OK' });
  expect(within(ai).getAllByRole('link', { name: /How it works/ }).map((link) => link.getAttribute('href'))).toEqual(['/hr/ai#ask', '/hr/ai#assistant', '/hr/ai#drafts', '/hr/ai#documents']);
  expect(within(screen.getByRole('navigation', { name: 'STECHAD HR' })).getByRole('link', { name: 'AI' })).toHaveAttribute('href', '/hr/ai');
  unmount();
  render(<MarketingApp pathname="/hr/ai" config={paths} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('AI that answers, drafts and fills in HR forms');
  for (const heading of ['Questions in plain words, answers as a chart.', 'An assistant on every HR page, with your own access.', 'First drafts in seconds, edited by you.', 'Fill a claim from a receipt photo.', 'How AI handles your records']) expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument();
  expect(screen.getByText(/Prompts and answers are not stored/)).toBeInTheDocument();
  for (const image of screen.getAllByRole('img').filter((img) => img.getAttribute('src')?.startsWith('/marketing/hr-ai'))) expect(image.getAttribute('alt')).toMatch(/demo company/);
});

it('module pages exist for each module, and an unknown module goes back to features', async () => {
  const { unmount } = render(<MarketingApp pathname="/hr/features/attendance" config={paths} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Clock in from any device.');
  unmount();
  render(<MarketingApp pathname="/hr/features/payroll" config={paths} />);
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Six HR modules');
});

it('pricing shows live plans, prices the team size and carries the plan into sign-up', async () => {
  const fetch = vi.fn(async () => json({ success: true, data: { product_key: 'hr', plans: [standard, free] } }));
  vi.stubGlobal('fetch', fetch);
  render(<MarketingApp pathname="/hr/pricing" config={hosted} />);
  expect(await screen.findByRole('heading', { name: 'Standard', level: 3 })).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/public\/billing\/plans\?product=hr$/), expect.anything());
  // Five people fit HR Free, which is listed first.
  expect(screen.getAllByRole('article')[0]).toHaveTextContent('HR Free');
  expect(within(screen.getByRole('article', { name: 'HR Free' })).getByRole('link', { name: 'Start free' })).toHaveAttribute('href', 'https://app.stechad.com/get-started?product=hr');
  fireEvent.change(screen.getByLabelText('How many people will use HR?'), { target: { value: '8' } });
  const card = screen.getByRole('article', { name: 'Standard' });
  expect(card).toHaveTextContent('₦3,500'); // ₦3,000 for 7 + one extra person at ₦500
  expect(within(card).getByRole('link', { name: 'Choose Standard' })).toHaveAttribute('href', 'https://app.stechad.com/get-started?product=hr&plan=st-2&seats=8');
  expect(within(screen.getByRole('article', { name: 'HR Free' })).getByRole('link', { name: 'Talk to sales' })).toHaveAttribute('href', '/contact?topic=sales&product=hr');
  const table = screen.getByRole('table');
  expect(within(table).getByRole('row', { name: /Job posts and hiring/ })).toHaveTextContent('5 job posts a month, then ₦100 each (up to 10)');
  expect(within(table).getByRole('row', { name: /Free trial/ })).toHaveTextContent('7 days');
});

it('pricing names payroll and the talent page instead of showing their keys', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ success: true, data: { plans: [{ ...standard, features: { ...standard.features, 'hr.payroll': feature(), 'hr.talent_page': feature() } }] } })));
  render(<MarketingApp pathname="/hr/pricing" config={hosted} />);
  expect((await screen.findAllByText('Payroll')).length).toBeGreaterThan(0);
  expect(screen.getAllByText('Public talent page').length).toBeGreaterThan(0);
  expect(screen.queryByText(/hr\./)).not.toBeInTheDocument();
});
it.each([[20, '₦200 for each person paid, after the first 20 each month'], [0, '₦200 for each person paid']])('pricing says what payroll costs with %i people included', async (included, price) => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ success: true, data: { plans: [{ ...standard, features: { ...standard.features, 'hr.payroll': feature(true, included, null, 20000) } }] } })));
  render(<MarketingApp pathname="/hr/pricing" config={hosted} />);
  expect(await screen.findByRole('article', { name: 'Standard' })).toHaveTextContent(`Payroll · ${price}`);
  expect(within(screen.getByRole('table')).getByRole('row', { name: /^Payroll/ })).toHaveTextContent(price);
});
it('pricing says nothing about payroll while the platform has it switched off', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ success: true, data: { plans: [standard, free] } }))); // the server leaves the feature out
  render(<MarketingApp pathname="/hr/pricing" config={hosted} />);
  await screen.findByRole('article', { name: 'Standard' }); expect(screen.queryByText(/payroll/i)).not.toBeInTheDocument();
});
it('pricing explains when plans cannot load and still offers the free start', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({ success: false }, 503)));
  render(<MarketingApp pathname="/pricing" config={paths} />);
  expect(await screen.findByText('Prices can’t be shown right now.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'start free' })).toHaveAttribute('href', '/get-started?product=hr');
});

it('the demo form checks fields, sends once, and thanks only after the server saved it', async () => {
  let release: (value: Response) => void = () => undefined;
  const fetch = vi.fn(() => new Promise<Response>((resolve) => { release = resolve; }));
  vi.stubGlobal('fetch', fetch);
  render(<MarketingApp pathname="/hr/demo" config={paths} />);
  fireEvent.click(screen.getByRole('button', { name: 'Request a demo' }));
  expect(screen.getByText('Enter your full name')).toBeInTheDocument();
  expect(screen.getByLabelText('Full name')).toHaveFocus();
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Example' } });
  fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'ada@company.example' } });
  fireEvent.change(screen.getByLabelText('Company'), { target: { value: 'Example Ltd' } });
  fireEvent.change(screen.getByLabelText('Team size'), { target: { value: '26-100' } });
  fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'Nigeria' } });
  fireEvent.click(screen.getByRole('button', { name: 'Request a demo' }));
  expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  expect(screen.queryByText('Thanks, we have your request.')).not.toBeInTheDocument();
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toMatch(/\/public\/demo-requests$/);
  expect(JSON.parse(String(init.body))).toEqual({ topic: 'demo', product_key: 'hr', full_name: 'Ada Example', email: 'ada@company.example', company: 'Example Ltd', team_size: '26-100', country: 'Nigeria' });
  release(json({ success: true, data: { received: true } }, 201));
  expect(await screen.findByText('Thanks, we have your request.')).toBeInTheDocument();
});

it('the contact form lets people ask sales and shows the server’s limit message', async () => {
  const fetch = vi.fn(async () => json({ success: false, code: 'DEMO_REQUEST_LIMIT', message: 'We already have several requests from you.' }, 429));
  vi.stubGlobal('fetch', fetch);
  render(<MarketingApp pathname="/contact?topic=sales" config={paths} />);
  expect(screen.getByRole('radio', { name: 'Ask sales a question' })).toBeChecked();
  for (const [label, value] of [['Full name', 'Ada'], ['Work email', 'ada@company.example'], ['Company', 'Example'], ['Country', 'Ghana']]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.change(screen.getByLabelText('Team size'), { target: { value: '1-5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send question' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('We already have several requests from you.');
  await waitFor(() => expect(JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)).topic).toBe('sales'));
});

it('careers keeps the talent sign-up and lists public jobs', async () => {
  const fetch = vi.fn(async () => json({ success: true, data: { jobs: [{ jobs_id: 'j1', title: 'Network engineer', location: 'Lagos', employment_type: 'full_time', remote: true }] } }));
  vi.stubGlobal('fetch', fetch);
  render(<MarketingApp pathname="/careers" config={paths} />);
  expect(screen.getByRole('link', { name: 'Join as talent' })).toHaveAttribute('href', '/talent-signup');
  expect(await screen.findByText('Network engineer')).toBeInTheDocument();
  expect(screen.getByText('Lagos · full time · Remote')).toBeInTheDocument();
});

it('careers explains when jobs cannot load', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
  render(<MarketingApp pathname="/careers" config={paths} />);
  expect(await screen.findByText(/Open jobs can't be shown right now/)).toBeInTheDocument();
});

it('redirects hosts only when hostnames are configured', () => {
  expect(hostRedirect(at('https://stechad-hub.vercel.app/'), paths)).toBeNull();
  expect(hostRedirect(at('https://hr.stechad.com/'), hosted)).toBe('https://stechad.com/hr');
  expect(hostRedirect(at('https://hr.stechad.com/pricing'), hosted)).toBe('https://stechad.com/hr/pricing');
  expect(hostRedirect(at('https://crm.stechad.com/'), hosted)).toBe('https://stechad.com/crm');
  expect(hostRedirect(at('https://app.stechad.com/'), hosted)).toBe('https://app.stechad.com/workspace');
  expect(hostRedirect(at('https://app.stechad.com/hr'), hosted)).toBe('https://stechad.com/hr');
  expect(hostRedirect(at('https://admin.stechad.com/'), hosted)).toBe('https://app.stechad.com/platform-admin.html');
  expect(hostRedirect(at('https://stechad.com/hr'), hosted)).toBeNull();
  expect(hostConfig({ VITE_APP_ORIGIN: 'http://evil.example' }).appOrigin).toBe('');
});

it('shows the Terms and the Privacy Policy with their own dates, contents and links to each other', () => {
  const { unmount } = render(<MarketingApp pathname="/terms" config={paths} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Terms and Conditions' })).toBeInTheDocument();
  expect(screen.getByText('Effective 20 December 2026')).toBeInTheDocument();
  expect(screen.queryByText(/version/i)).not.toBeInTheDocument();
  const contents = screen.getByRole('navigation', { name: 'On this page' });
  expect(within(contents).getByRole('link', { name: 'Plans, trials and payment' })).toHaveAttribute('href', '#plans');
  expect(screen.getByRole('heading', { level: 2, name: 'Law and disputes' })).toBeInTheDocument();
  expect(within(contents).getByRole('link', { name: 'Read the Privacy Policy' })).toHaveAttribute('href', '/privacy');
  unmount();
  render(<MarketingApp pathname="/privacy" config={paths} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(screen.getByText('Effective 30 December 2026')).toBeInTheDocument();
  expect(screen.queryByText(/version/i)).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'What we do not do' })).toBeInTheDocument();
  const footer = screen.getByRole('contentinfo');
  expect(within(footer).getByRole('link', { name: 'Terms and Conditions' })).toHaveAttribute('href', '/terms');
  expect(within(footer).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
});

it('each page tells search engines its one address, and a missing page asks not to be listed', () => {
  const tag = (selector: string) => document.head.querySelector(selector);
  window.history.replaceState(null, '', '/hr/pricing/?utm_source=x');
  const { unmount } = render(<MarketingApp pathname="/hr/pricing" config={paths} />);
  expect(tag('link[rel="canonical"]')).toHaveAttribute('href', `${window.location.origin}/hr/pricing`);
  expect(tag('meta[property="og:title"]')).toHaveAttribute('content', document.title);
  expect(tag('meta[name="robots"]')).toBeNull();
  unmount();
  render(<MarketingApp pathname="/nowhere" config={paths} />);
  expect(tag('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(tag('link[rel="canonical"]')).toBeNull();
  window.history.replaceState(null, '', '/');
});
