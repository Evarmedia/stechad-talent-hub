import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import DataExport, { type DataExportRow } from './DataExport';

type Call = { method: string; url: string; organization?: string };
function serve(handler: (call: Call) => { status?: number; data: unknown }) {
  const calls: Call[] = [];
  api.api.defaults.adapter = async config => {
    const call = { method: String(config.method), url: String(config.url).replace(/^\/+/, ''), organization: config.headers['X-Organization-Id'] };
    calls.push(call);
    const { status = 200, data } = handler(call);
    if (status >= 400) throw Object.assign(new Error('failed'), { config, response: { config, status, statusText: 'Error', headers: {}, data } });
    return { config, status, statusText: 'OK', headers: {}, data };
  };
  return calls;
}
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3600000).toISOString();
const inDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const row = (overrides: Partial<DataExportRow>): DataExportRow => ({ export_id: 'e1', status: 'ready', size_bytes: 2 * 1024 * 1024, created_at: hoursAgo(30), expires_at: inDays(6), ...overrides });
afterEach(() => { vi.restoreAllMocks(); });

it('requests an organization export once, then shows it being prepared', async () => {
  api.setToken('identity'); api.setOrganization('org-a');
  let exports: DataExportRow[] = [];
  const calls = serve(call => {
    if (call.method === 'post') { exports = [row({ status: 'pending', created_at: hoursAgo(0), expires_at: null, size_bytes: null })]; return { status: 202, data: { success: true, data: { export: exports[0] } } }; }
    return { data: { success: true, data: { exports, next_request_at: exports.length ? inDays(1) : null } } };
  });
  render(<><DataExport path="organizations/org-a/exports" scope="organization" /><Toaster /></>);
  const button = await screen.findByRole('button', { name: 'Export organization data' });
  expect(screen.getByText(/Chats aren't included/)).toBeInTheDocument();
  fireEvent.click(button); fireEvent.click(button);
  expect(await screen.findByText('Preparing your export.')).toBeInTheDocument();
  expect(calls.filter(call => call.method === 'post')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Export organization data' })).toBeDisabled();
});

it('downloads a ready export through a short-lived link', async () => {
  api.setToken('identity');
  const assign = vi.fn();
  vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign });
  const calls = serve(call => call.url.endsWith('/download')
    ? { data: { success: true, data: { url: 'https://storage.example.test/export.zip', expires_in: 300 } } }
    : { data: { success: true, data: { exports: [row({ requested_by: { email: 'ada@example.test', first_name: 'Ada' } })], next_request_at: null } } });
  render(<><DataExport path="organizations/org-a/exports" scope="organization" /><Toaster /></>);
  expect(await screen.findByText('Export ready · 2.0 MB')).toBeInTheDocument();
  expect(screen.getByText(/by Ada\./)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export organization data' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Download ZIP' }));
  await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://storage.example.test/export.zip'));
  expect(calls.at(-1)?.url).toBe('organizations/org-a/exports/e1/download');
});

it('personal exports belong to the account, not the selected organization, and say when the next one is allowed', async () => {
  api.setToken('identity'); api.setOrganization('org-a');
  const calls = serve(() => ({ data: { success: true, data: { exports: [row({ status: 'failed', created_at: hoursAgo(1) }), row({ export_id: 'e0', status: 'expired', created_at: hoursAgo(2), expires_at: null })], next_request_at: inDays(0.9) } } }));
  render(<><DataExport path="account/exports" scope="personal" /><Toaster /></>);
  expect(await screen.findByText(/couldn't be prepared/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download my data' })).toBeDisabled();
  expect(screen.getByText(/one export a day\. Next available/)).toBeInTheDocument();
  expect(calls[0].organization).toBeUndefined();
});

it('shows a failed request as an error and keeps the page usable', async () => {
  api.setToken('identity');
  serve(call => call.method === 'post'
    ? { status: 400, data: { success: false, message: 'Export requests are paused.', code: 'TEST' } }
    : { data: { success: true, data: { exports: [], next_request_at: null } } });
  render(<><DataExport path="account/exports" scope="personal" /><Toaster /></>);
  fireEvent.click(await screen.findByRole('button', { name: 'Download my data' }));
  expect(await screen.findByText('Export requests are paused.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download my data' })).toBeEnabled();
});
