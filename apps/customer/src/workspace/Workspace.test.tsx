import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import App from '../App';
import api from '@stechad/platform-client/apiService';
import type { Product } from '@stechad/platform-client/contracts/products';
let manager = true, active = false, organizationName = 'Alpha', calls: { url: string; body: Record<string, unknown>; method: string }[];
const products = (): Product[] => [{ product_key: 'hr', name: 'HR', description: 'People operations', status: 'available', activation: { status: 'active' }, can_access: active, access_reason: active ? null : 'PRODUCT_ASSIGNMENT_REQUIRED', access_role: active ? 'Staff' : null, subscription: manager ? { plan_name: 'HR Free', seats_used: 3, seat_quantity: 5, can_access: true, status: 'active', period_end: '2027-01-03T00:00:00Z' } : null }, ...['crm', 'finance', 'projects'].map(key => ({ product_key: key, name: key === 'crm' ? 'CRM' : key[0].toUpperCase() + key.slice(1), status: 'coming_soon', activation: null, can_access: false }))];
let handler: ((url: string, body: Record<string, unknown>, method: string) => unknown | Promise<unknown>) | undefined;
let access: typeof handler;
beforeEach(() => {
  manager = true; active = false; organizationName = 'Alpha'; calls = []; handler = undefined; access = undefined;
  window.history.replaceState({}, '', '/workspace'); sessionStorage.clear(); localStorage.removeItem('stechad.console-sidebar-folded'); api.setToken('workspace-owner'); api.setOrganization('a');
  api.api.defaults.adapter = async config => {
    const url = '/' + (config.url || '').replace(/^\/+/, ''), method = config.method || 'get', body = config.data ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    let data: unknown;
    if (url === '/auth/me') data = { user: { user_id: 'owner', first_name: 'Samira', email: 'owner@example.test', role: active ? 'staff' : null }, organizations: [{ organization_id: 'a', name: organizationName, membership_role: manager ? 'owner' : 'member' }, { organization_id: 'b', name: 'Beta', membership_role: 'member' }], active_organization_id: config.headers['X-Organization-Id'] || 'a' };
    // Join and support access sections load alongside organization settings for managers.
    else if (/\/(join-code|join-requests|support-access)/.test(url)) data = access ? await access(url, body, method) : url.endsWith('/join-code') ? { enabled: false, join_code: null, rotated_at: null } : url.includes('join-requests') ? { requests: [] } : { grants: [] };
    else if (handler && (data = await handler(url, body, method)) !== undefined) { /* handled */ }
    else if (/\/organizations\/[ab]\/products$/.test(url)) data = { products: products(), can_manage: manager };
    else throw new Error(`Unexpected request ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
});
// The console sidebar loads products and, for managers, pending join requests; nothing from HR.
const consoleTraffic = () => calls.every(call => ['/auth/me', '/organizations/a/products', '/organizations/a/join-requests'].includes(call.url));
it('lands on the HR product page without HR authority, private HR traffic or invented product availability', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'HR' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/organization/products/hr');
  expect(screen.getByText('3 of 5 seats assigned')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Assign yourself a role' })).toHaveAttribute('href', '/organization/products/hr/access');
  const sidebar = screen.getByRole('navigation', { name: 'Organization console' });
  expect(within(sidebar).getAllByText('Soon')).toHaveLength(3);
  expect(within(sidebar).getByRole('link', { name: 'Billing' })).toHaveAttribute('href', '/organization/billing');
  expect(screen.getByRole('link', { name: 'Access' })).toHaveAttribute('href', '/organization/products/hr/access');
  expect(screen.queryByRole('button', { name: 'Switch product' })).not.toBeInTheDocument();
  expect(consoleTraffic()).toBe(true);
});
it('folds the console sidebar into the icon rail, keeps link names and remembers the choice', async () => {
  const { unmount } = render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'HR' });
  const sidebar = screen.getByRole('navigation', { name: 'Organization console' });
  const collapse = within(sidebar).getByRole('button', { name: 'Collapse sidebar' });
  expect(collapse).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(collapse);
  expect(sidebar).toHaveClass('folded');
  expect(within(sidebar).getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false');
  expect(within(sidebar).getByRole('link', { name: 'Billing' })).toHaveAttribute('href', '/organization/billing');
  expect(within(sidebar).getByRole('link', { name: 'Organization settings' })).toBeInTheDocument();
  expect(within(sidebar).getByRole('link', { name: 'CRM (coming soon)' })).toBeInTheDocument();
  expect(within(sidebar).getByRole('link', { name: 'HR' })).toHaveAttribute('aria-current', 'page');
  unmount(); render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'HR' });
  expect(screen.getByRole('navigation', { name: 'Organization console' })).toHaveClass('folded');
  fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expect(within(screen.getByRole('navigation', { name: 'Organization console' })).getByRole('link', { name: 'Settings' })).toBeInTheDocument();
});
it('puts coming-soon products after the organization pages on phones', async () => {
  const width = window.innerWidth;
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 });
  try {
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: 'HR' });
    const links = within(screen.getByRole('navigation', { name: 'Organization console' })).getAllByRole('link');
    expect(links.map(link => link.getAttribute('href')?.split('/').pop())).toEqual(['hr', 'members', 'billing', 'settings', 'crm', 'finance', 'projects']);
  } finally { window.innerWidth = width; }
});
it('routes an expired subscription to billing while preserving workspace access', async () => {
  handler = url => { if (!url.endsWith('/products')) return undefined; const rows = products(); rows[0].access_reason = 'SUBSCRIPTION_UNAVAILABLE'; rows[0].subscription = { ...rows[0].subscription!, status: 'trial_expired', can_access: false }; return { products: rows, can_manage: true }; };
  render(<App />);
  expect(await screen.findByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', '/organization/billing');
  expect(screen.getByText('Subscription unavailable')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Open HR' })).not.toBeInTheDocument();
});
it('keeps member navigation separate from organization management authority', async () => {
  manager = false; render(<App />);
  expect(await screen.findByText('Ask your organization administrator to manage HR access.')).toBeInTheDocument();
  const sidebar = screen.getByRole('navigation', { name: 'Organization console' });
  expect(within(sidebar).queryByRole('link', { name: 'Billing' })).not.toBeInTheDocument();
  expect(within(sidebar).queryByRole('link', { name: 'Members' })).not.toBeInTheDocument();
  expect(within(sidebar).getByRole('link', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Access' })).not.toBeInTheDocument();
  expect(calls.some(call => call.url.endsWith('/join-requests'))).toBe(false);
});
it('opens the overview for members who follow an access tab link', async () => {
  manager = false; window.history.replaceState({}, '', '/organization/products/hr/access');
  render(<App />);
  expect(await screen.findByText('Ask your organization administrator to manage HR access.')).toBeInTheDocument();
  expect(calls.some(call => call.url.includes('/products/hr/access'))).toBe(false);
});
it('discards the previous company workspace while switching organizations', async () => {
  let release: ((value: unknown) => void) | undefined;
  handler = url => url === '/organizations/a/products' ? new Promise(resolve => { release = resolve; }) : url === '/organizations/b/products' ? { products: [{ ...products()[0], subscription: { ...products()[0].subscription!, plan_name: 'Beta plan' } }], can_manage: false } : undefined;
  window.history.replaceState({}, '', '/organization/products/hr');
  render(<App />); await waitFor(() => expect(release).toBeTypeOf('function'));
  fireEvent.change(screen.getByLabelText('Organization'), { target: { value: 'b' } });
  await screen.findByText('Ask your organization administrator to manage HR access.');
  release?.({ products: products(), can_manage: true }); await new Promise(resolve => setTimeout(resolve, 10));
  expect(screen.queryByText('HR Free')).not.toBeInTheDocument();
  expect(screen.queryByText('Beta plan')).not.toBeInTheDocument();
});
const organizationHandler = (canManage = true) => (url: string, body: Record<string, unknown>, method: string) => {
  if (url === '/organizations/a' && method === 'patch') { organizationName = String(body.name); return { organization: { organization_id: 'a', name: organizationName, slug: 'alpha' } }; }
  if (url === '/organizations/a') return { organization: { organization_id: 'a', name: organizationName, slug: 'alpha' }, can_manage: canManage };
  if (url.endsWith('/members')) return { members: [] };
  if (url.endsWith('/invitations')) return { invitation: {} };
  return undefined;
};
it('edits the organization name on settings without loading the member directory', async () => {
  window.history.replaceState({}, '', '/organization/settings');
  handler = organizationHandler();
  render(<App />); await screen.findByLabelText('Organization name');
  expect(screen.queryByRole('button', { name: 'Send invitation' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Organization name'), { target: { value: 'Renamed Alpha' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save organization' }));
  await waitFor(() => expect(screen.getByLabelText('Organization')).toHaveDisplayValue('Renamed Alpha'));
  expect(calls.some(call => call.url.endsWith('/members'))).toBe(false);
});
it('invites members from the members page without granting HR authority', async () => {
  window.history.replaceState({}, '', '/organization/members');
  handler = organizationHandler();
  render(<App />); await screen.findByRole('heading', { level: 1, name: 'Members' });
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: ' INVITED@example.test ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByText(/Invitation sent to/)).toBeInTheDocument();
  expect(calls.find(call => call.url.endsWith('/invitations'))?.body).toEqual({ email: 'invited@example.test', first_name: '', membership_role: 'member', hr_access_requested: false });
});
it('renders read-only organization details for members and does not request the member directory', async () => {
  manager = false; window.history.replaceState({}, '', '/organization/settings');
  handler = organizationHandler(false);
  render(<App />); await screen.findByText(/Only an organization owner/);
  expect(screen.queryByRole('button', { name: 'Save organization' })).not.toBeInTheDocument();
  expect(calls.some(call => call.url.endsWith('/members'))).toBe(false);
});
it('validates invitation email with focus before sending a request', async () => {
  window.history.replaceState({}, '', '/organization/members');
  handler = organizationHandler();
  render(<App />); await screen.findByRole('button', { name: 'Send invitation' });
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email address')).toHaveFocus();
  expect(calls.some(call => call.url.endsWith('/invitations'))).toBe(false);
});

it('revalidates history navigation into HR before mounting private providers', async () => {
  active = true;
  render(<App />); await screen.findByText('3 of 5 seats assigned');
  const initialSessionCalls = calls.filter(call => call.url === '/auth/me').length;
  active = false;
  await act(async () => {
    window.history.pushState({}, '', '/admin');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(await screen.findByText(/HR access is unavailable in this organization/)).toBeInTheDocument();
  expect(calls.filter(call => call.url === '/auth/me')).toHaveLength(initialSessionCalls + 1);
  expect(consoleTraffic()).toBe(true);
});

it('lets managers share a join code and approve join requests on Members, then approve support access on Settings', async () => {
  window.history.replaceState({}, '', '/organization/members');
  handler = organizationHandler();
  let enabled = false, requests = [{ request_id: 'r1', created_at: '2026-12-01T00:00:00Z', user: { email: 'joiner@example.test', first_name: 'Jo' } }];
  let grant = { grant_id: 'g1', reason: 'Leave balance looks wrong', duration_minutes: 45, status: 'pending', requested_at: '2026-12-01T00:00:00Z', expires_at: null as string | null, requested_by: { email: 'support@stechad.com' } };
  access = (url, body, method) => {
    if (url.endsWith('/join-code')) { if (method === 'patch') enabled = Boolean(body.enabled); return { enabled, join_code: enabled ? 'ABCDE-12345' : null, rotated_at: null }; }
    if (url.endsWith('/r1/approve')) { requests = []; return { request: { request_id: 'r1', status: 'approved' } }; }
    if (url.includes('join-requests')) return { requests };
    if (url.endsWith('/g1/approve')) { grant = { ...grant, status: 'active', expires_at: '2026-12-01T01:00:00Z' }; return { grant }; }
    return { grants: [grant] };
  };
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on join code' }));
  expect(await screen.findByLabelText('Join code')).toHaveTextContent('ABCDE-12345');
  fireEvent.click(within(screen.getByRole('region', { name: 'Join code' })).getByRole('button', { name: 'Approve' }));
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('joiner@example.test becomes a member');
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText('No one is waiting.')).toBeInTheDocument();
  expect(calls.some(call => call.url === '/organizations/a/join-requests/r1/approve' && call.method === 'post')).toBe(true);
  expect(calls.some(call => call.url.includes('/products/'))).toBe(false);
  expect(screen.queryByRole('region', { name: 'Support access' })).not.toBeInTheDocument();

  fireEvent.click(within(screen.getByRole('navigation', { name: 'Organization console' })).getByRole('link', { name: 'Settings' }));
  const support = await screen.findByRole('region', { name: 'Support access' });
  expect(support).toHaveTextContent('Waiting for your decision');
  fireEvent.click(within(support).getByRole('button', { name: 'Approve' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(within(dialog).getAllByRole('option').map(option => option.textContent)).toEqual(['15 minutes', '30 minutes', '45 minutes']);
  fireEvent.change(within(dialog).getByLabelText('Allow access for'), { target: { value: '30' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
  expect(await within(support).findByRole('button', { name: 'End access now' })).toBeInTheDocument();
  expect(calls.find(call => call.url === '/organizations/a/support-access/g1/approve')?.body).toEqual({ duration_minutes: 30 });
});
it('shows managers how many trial days are left on the product card', async () => {
  handler = url => { if (!url.endsWith('/products')) return undefined; const rows = products(); rows[0].subscription = { ...rows[0].subscription!, plan_name: 'HR Professional', status: 'trialing', trial_end: new Date(Date.now() + 2.5 * 86400000).toISOString() }; return { products: rows, can_manage: true }; };
  render(<App />);
  expect(await screen.findByText('Trial · 3 days left')).toBeInTheDocument();
});
