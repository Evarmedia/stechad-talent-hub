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
  window.history.replaceState({}, '', '/workspace'); sessionStorage.clear(); api.setToken('workspace-owner'); api.setOrganization('a');
  api.api.defaults.adapter = async config => {
    const url = '/' + (config.url || '').replace(/^\/+/, ''), method = config.method || 'get', body = config.data ? JSON.parse(config.data) : {};
    calls.push({ url, method, body });
    let data: unknown;
    if (url === '/auth/me') data = { user: { user_id: 'owner', first_name: 'Samira', email: 'owner@example.test', role: active ? 'staff' : null }, organizations: [{ organization_id: 'a', name: organizationName, membership_role: manager ? 'owner' : 'member' }, { organization_id: 'b', name: 'Beta', membership_role: 'member' }], active_organization_id: config.headers['X-Organization-Id'] || 'a' };
    // Join and support access sections load alongside organization settings for managers.
    else if (/\/(join-code|join-requests|support-access)/.test(url)) data = access ? await access(url, body, method) : url.endsWith('/join-code') ? { enabled: false, join_code: null, rotated_at: null } : url.includes('join-requests') ? { requests: [] } : { grants: [] };
    else if (handler) data = await handler(url, body, method);
    else if (/\/organizations\/[ab]\/products$/.test(url)) data = { products: products(), can_manage: manager };
    else throw new Error(`Unexpected request ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
});
it('opens the unified workspace without HR authority, private HR traffic or invented product availability', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'HR Free' })).toBeInTheDocument();
  expect(screen.getByText('3 of 5 seats assigned')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Manage HR access' })).toHaveAttribute('href', '/organization/products');
  expect(screen.getAllByText('Coming soon')).toHaveLength(3);
  expect(screen.getByRole('link', { name: 'Subscriptions' })).toBeInTheDocument();
  expect(calls.every(call => call.url === '/auth/me' || call.url === '/organizations/a/products')).toBe(true);
});
it('shows current product switching choices with inaccessible and future products disabled', async () => {
  render(<App />); await screen.findByText('3 of 5 seats assigned');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Switch product' }), { key: 'Enter', code: 'Enter' });
  expect(await screen.findByRole('menuitem', { name: 'HR Access unavailable' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('menuitem', { name: 'CRM Coming soon' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('menuitem', { name: 'Workspace' })).not.toHaveAttribute('aria-disabled');
});
it('routes an expired subscription to billing while preserving workspace access', async () => {
  handler = () => { const rows = products(); rows[0].access_reason = 'SUBSCRIPTION_UNAVAILABLE'; rows[0].subscription = { ...rows[0].subscription!, status: 'trial_expired', can_access: false }; return { products: rows, can_manage: true }; };
  render(<App />);
  const links = await screen.findAllByRole('link', { name: 'Manage subscription' });
  expect(links.every(link => link.getAttribute('href') === '/organization/billing')).toBe(true);
  expect(screen.getByText('Subscription unavailable')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Open HR' })).not.toBeInTheDocument();
});
it('keeps member navigation separate from organization management authority', async () => {
  manager = false; render(<App />);
  expect(await screen.findByRole('heading', { name: 'Your HR access' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Subscriptions' })).not.toBeInTheDocument();
  expect(screen.getByText('Ask your organization administrator to manage HR access.')).toBeInTheDocument();
});
it('discards the previous company workspace while switching organizations', async () => {
  let release: ((value: unknown) => void) | undefined;
  handler = url => url === '/organizations/a/products' ? new Promise(resolve => { release = resolve; }) : { products: [{ ...products()[0], name: 'HR', subscription: { ...products()[0].subscription!, plan_name: 'Beta plan' } }], can_manage: false };
  render(<App />); await waitFor(() => expect(release).toBeTypeOf('function'));
  fireEvent.change(screen.getByLabelText('Organization'), { target: { value: 'b' } });
  await screen.findByRole('heading', { name: 'Your HR access' });
  release?.({ products: products(), can_manage: true }); await new Promise(resolve => setTimeout(resolve, 10));
  expect(screen.queryByRole('heading', { name: 'HR Free' })).not.toBeInTheDocument();
  expect(screen.getByText('Your tools for Beta.')).toBeInTheDocument();
});
it('edits organization name and invites membership without granting HR authority', async () => {
  window.history.replaceState({}, '', '/organization/settings');
  handler = (url, body, method) => {
    if (url === '/organizations/a' && method === 'patch') { organizationName = String(body.name); return { organization: { organization_id: 'a', name: organizationName, slug: 'alpha' } }; }
    if (url === '/organizations/a') return { organization: { organization_id: 'a', name: organizationName, slug: 'alpha' }, can_manage: true };
    if (url.endsWith('/members')) return { members: [] };
    if (url.endsWith('/invitations')) return { invitation: {} };
    throw new Error(`Unexpected ${url}`);
  };
  render(<App />); await screen.findByLabelText('Organization name');
  fireEvent.change(screen.getByLabelText('Organization name'), { target: { value: 'Renamed Alpha' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save organization' }));
  await waitFor(() => expect(screen.getByLabelText('Organization')).toHaveDisplayValue('Renamed Alpha'));
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: ' INVITED@example.test ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByText(/Invitation sent to/)).toBeInTheDocument();
  expect(calls.find(call => call.url.endsWith('/invitations'))?.body).toEqual({ email: 'invited@example.test', first_name: '', membership_role: 'member', hr_access_requested: false });
});
it('renders read-only organization details for members and does not request the member directory', async () => {
  manager = false; window.history.replaceState({}, '', '/organization/settings');
  handler = url => { expect(url).toBe('/organizations/a'); return { organization: { organization_id: 'a', name: 'Alpha', slug: 'alpha' }, can_manage: false }; };
  render(<App />); await screen.findByText(/Only an organization owner/);
  expect(screen.queryByRole('button', { name: 'Save organization' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send invitation' })).not.toBeInTheDocument();
});
it('validates invitation email with focus before sending a request', async () => {
  window.history.replaceState({}, '', '/organization/settings');
  handler = url => url.endsWith('/members') ? { members: [] } : { organization: { organization_id: 'a', name: 'Alpha', slug: 'alpha' }, can_manage: true };
  render(<App />); await screen.findByRole('button', { name: 'Send invitation' });
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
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
  expect(calls.every(call => call.url === '/auth/me' || call.url === '/organizations/a/products')).toBe(true);
});

it('lets managers share a join code, approve join requests and approve time-boxed support access', async () => {
  window.history.replaceState({}, '', '/organization/settings');
  handler = url => url.endsWith('/members') ? { members: [] } : { organization: { organization_id: 'a', name: 'Alpha', slug: 'alpha' }, can_manage: true };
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

  const support = screen.getByRole('region', { name: 'Support access' });
  expect(support).toHaveTextContent('Waiting for your decision');
  fireEvent.click(within(support).getByRole('button', { name: 'Approve' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(within(dialog).getAllByRole('option').map(option => option.textContent)).toEqual(['15 minutes', '30 minutes', '45 minutes']);
  fireEvent.change(within(dialog).getByLabelText('Allow access for'), { target: { value: '30' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
  expect(await within(support).findByRole('button', { name: 'End access now' })).toBeInTheDocument();
  expect(calls.find(call => call.url === '/organizations/a/support-access/g1/approve')?.body).toEqual({ duration_minutes: 30 });
});
