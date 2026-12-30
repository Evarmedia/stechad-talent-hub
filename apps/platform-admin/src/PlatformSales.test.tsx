import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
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

it('lets sales managers triage a request with AI and copy the suggested reply', async () => {
  api.setToken('sales-manager');
  const triaged: string[] = []; let failNext = true;
  const writeText = vi.fn(async () => {}); Object.assign(navigator, { clipboard: { writeText } });
  api.api.defaults.adapter = async config => {
    if (config.method?.toLowerCase() === 'post') {
      triaged.push(config.url!);
      if (failNext) { failNext = false; return Promise.reject(Object.assign(new Error('Request failed'), { config, isAxiosError: true, response: { config, status: 503, statusText: 'Unavailable', headers: {}, data: { success: false, code: 'AI_DISABLED', message: 'AI is turned off for now. Everything else works as usual.' } } })); }
      return ok(config, { summary: 'A clinic group wants leave approvals.', fit: 'strong', fit_reason: 'HR is available and fits a team of their size.', reply: 'Hello,\n\nThanks for asking about Stechad HR.' });
    }
    return ok(config, { requests: [request()], total: 1, counts: { new: 1, contacted: 0, closed: 0 } });
  };
  render(<><Toaster /><PlatformSales identity={identity(['platform.sales.read', 'platform.sales.manage'])} onAuthorizationChanged={() => {}} /></>);
  fireEvent.click(await screen.findByRole('button', { name: 'Triage with AI' }));
  const dialog = await screen.findByRole('dialog', { name: 'Triage: Example Ltd' });
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('AI is turned off for now.');
  expect(within(dialog).getByRole('button', { name: 'Copy reply' })).toBeDisabled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
  expect(await within(dialog).findByText('Strong fit')).toBeInTheDocument();
  expect(within(dialog).getByText('A clinic group wants leave approvals.')).toBeInTheDocument();
  expect(triaged).toEqual(Array(2).fill('/platform/sales/requests/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/ai/triage'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Copy reply' }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('Hello,\n\nThanks for asking about Stechad HR.'));
  expect(await screen.findByText('Reply copied.')).toBeInTheDocument();
});

it('shows no triage button to read-only staff', async () => {
  api.setToken('sales-viewer');
  api.api.defaults.adapter = async config => ok(config, { requests: [request()], total: 1, counts: {} });
  render(<PlatformSales identity={identity(['platform.sales.read'])} onAuthorizationChanged={() => {}} />);
  await screen.findByRole('heading', { name: 'Example Ltd · Demo' });
  expect(screen.queryByRole('button', { name: 'Triage with AI' })).not.toBeInTheDocument();
});

it('lets a super admin copy new request emails to more addresses', async () => {
  api.setToken('boss'); const saved: unknown[] = []; let copy_to = ['ola@example.test'];
  api.api.defaults.adapter = async config => {
    if (config.url !== '/platform/sales/settings') return ok(config, { requests: [], total: 0, counts: {} });
    if (config.method === 'put') { const body = JSON.parse(config.data); saved.push(body); copy_to = body.copy_to; }
    return ok(config, { main_address: 'sales@example.test', copy_to, max: 10, updated_at: '2026-12-30T10:00:00.000Z' });
  };
  render(<PlatformSales identity={identity(['platform.sales.read', 'platform.sales.settings'])} onAuthorizationChanged={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Change copies' }));
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByLabelText('Email addresses')).toHaveValue('ola@example.test');
  fireEvent.change(within(dialog).getByLabelText('Email addresses'), { target: { value: 'ola@example.test\n ben@example.test, ' } });
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Ben joined sales' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save copies' }));
  await waitFor(() => expect(saved).toEqual([{ copy_to: ['ola@example.test', 'ben@example.test'], updated_at: '2026-12-30T10:00:00.000Z', reason: 'Ben joined sales' }]));
  expect(await screen.findByText(/with a copy to ola@example.test, ben@example.test/)).toBeInTheDocument();
});
