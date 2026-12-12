import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import PlatformSales, { type DemoRequest } from './PlatformSales';
import type { PlatformIdentity } from './PlatformApp';

const identity = (permissions: string[]): PlatformIdentity => ({ user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions, mfa: { enrolled: true, verified: true, assurance_expires_at: null }, requires_mfa_enrollment: false });
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} }) as never;
const request = (overrides: Partial<DemoRequest> = {}): DemoRequest => ({ request_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', topic: 'demo', product_key: 'hr', full_name: 'Ada Example', email: 'ada@company.example', company: 'Example Ltd', team_size: '26-100', country: 'Nigeria', phone: null, message: 'Leave approvals, please.', status: 'new', staff_note: null, closed_at: null, redacted_at: null, created_at: '2026-12-12T10:00:00Z', ...overrides });

it('lists new requests read-only for viewers and filters by status and search', async () => {
  api.setToken('sales-viewer');
  const asked: unknown[] = [];
  api.api.defaults.adapter = async config => { expect(config.url).toBe('/platform/sales/requests'); asked.push(config.params); return ok(config, { requests: [request()], total: 1, counts: { new: 1, contacted: 0, closed: 2 } }); };
  render(<PlatformSales identity={identity(['platform.sales.read'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'Example Ltd · Demo' })).toBeInTheDocument();
  expect(screen.getByText('Leave approvals, please.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mark as/ })).not.toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Closed (2)' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Closed (2)' }));
  fireEvent.change(screen.getByLabelText('Company, name or email'), { target: { value: 'example' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(asked[asked.length - 1]).toEqual({ status: 'closed', search: 'example', limit: 100 }));
  expect(asked[0]).toEqual({ status: 'new', limit: 100 });
});

it('lets sales managers mark a request as contacted and save a note', async () => {
  api.setToken('sales-manager');
  const patches: unknown[] = []; let current = request();
  api.api.defaults.adapter = async config => {
    if (config.method?.toLowerCase() === 'patch') { expect(config.url).toBe(`/platform/sales/requests/${current.request_id}`); const body = JSON.parse(config.data); patches.push(body); current = { ...current, ...body }; return ok(config, { request: current }); }
    return ok(config, { requests: [current], total: 1, counts: { new: 1, contacted: 0, closed: 0 } });
  };
  render(<><Toaster /><PlatformSales identity={identity(['platform.sales.read', 'platform.sales.manage'])} onAuthorizationChanged={() => {}} /></>);
  const card = (await screen.findByRole('heading', { name: 'Example Ltd · Demo' })).closest('section')!;
  fireEvent.change(within(card).getByLabelText('Staff note'), { target: { value: 'Called, demo on Tuesday' } });
  fireEvent.click(within(card).getByRole('button', { name: 'Save note' }));
  await waitFor(() => expect(patches).toEqual([{ staff_note: 'Called, demo on Tuesday' }]));
  fireEvent.click(within(screen.getByRole('heading', { name: 'Example Ltd · Demo' }).closest('section')!).getByRole('button', { name: 'Mark as contacted' }));
  await waitFor(() => expect(patches[1]).toEqual({ status: 'contacted' }));
  expect(await screen.findByText('Marked as contacted.')).toBeInTheDocument();
});

it('hides personal details of requests cleaned up after a year', async () => {
  api.setToken('sales-viewer');
  api.api.defaults.adapter = async config => ok(config, { requests: [request({ status: 'closed', full_name: null, email: null, message: null, redacted_at: '2027-12-12T00:00:00Z' })], total: 1, counts: {} });
  render(<PlatformSales identity={identity(['platform.sales.read', 'platform.sales.manage'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText(/Personal details were removed/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mark as/ })).not.toBeInTheDocument();
});
