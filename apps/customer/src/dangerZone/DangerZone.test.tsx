import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuthContext';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import OrganizationBoundary from '../components/OrganizationBoundary';
import OrganizationSettings from '../workspace/OrganizationSettings';

const KORA = { organization_id: 'a', name: 'Kora Studio', slug: 'kora-studio', membership_role: 'owner' };
let status = 'active', codeRecent = false;
const posts: { url: string; data: unknown }[] = [];
const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
beforeEach(() => {
  sessionStorage.clear(); api.setToken('identity'); status = 'active'; codeRecent = false; posts.length = 0;
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, '');
    if (config.method === 'post') {
      posts.push({ url, data: JSON.parse(String(config.data || '{}')) });
      if (url.endsWith('/deactivate')) status = 'deactivated';
      if (url.endsWith('/deletion-code') && codeRecent) return Promise.reject(Object.assign(new Error('Too soon'), { config, response: { config, status: 429, statusText: 'Too Many Requests', headers: {}, data: { success: false, message: 'A code was just sent. Wait a minute before asking for another.', code: 'CONFIRMATION_CODE_RECENT', retry_at: new Date(Date.now() + 40_000).toISOString() } } }));
      if (url.endsWith('/deletion-code')) return reply(config, { expires_at: '2026-12-19T10:10:00Z', email: 'ada@example.test' });
      if (url.endsWith('/delete')) { status = 'archived'; return reply(config, { organization: { ...KORA, status, purge_after: '2027-01-18T10:00:00Z' } }); }
      if (url.endsWith('/reactivate')) { status = 'active'; return reply(config, { organization: { ...KORA, status }, plan: 'moved_to_free' }); }
      return reply(config, { organization: { ...KORA, status } });
    }
    if (url.endsWith('/exports')) return reply(config, { exports: [], next_request_at: null });
    if (url === 'organizations/a') return reply(config, { organization: { ...KORA, status }, can_manage: true });
    const organization = { ...KORA, status, deactivated_at: status === 'deactivated' ? '2026-12-19T10:00:00Z' : null };
    if (status === 'archived') return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: null, effective_permissions: [] }, organizations: [], active_organization_id: null, features: [] });
    return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: status === 'active' ? 'admin' : null, effective_permissions: [] }, organizations: [organization], active_organization_id: 'a', features: [] });
  };
});
const show = () => render(<MemoryRouter initialEntries={['/organization/settings']}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes><Route path="/organization/settings" element={<OrganizationSettings />} /><Route path="/organization/billing" element={<h1>Billing</h1>} /></Routes></OrganizationBoundary></AuthProvider></QueryClientProvider><Toaster /></MemoryRouter>);

it('an owner deactivates after typing the phrase, then sees the deactivated page and can reactivate', async () => {
  show();
  const zone = await screen.findByRole('region', { name: 'Danger zone' });
  fireEvent.click(within(zone).getByRole('button', { name: 'Deactivate organization' }));
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText(/Time already paid for is not refunded/)).toBeInTheDocument();
  const confirm = within(dialog).getByRole('button', { name: 'Deactivate organization' });
  expect(confirm).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/To confirm, type/), { target: { value: ' Deactivate KORA-studio ' } });
  fireEvent.click(confirm);
  expect(await screen.findByRole('heading', { name: 'Kora Studio is deactivated' })).toBeInTheDocument();
  expect(posts[0]).toEqual({ url: 'organizations/a/deactivate', data: { confirmation: 'Deactivate KORA-studio' } }); // what was typed; the server checks it too
  expect(screen.getByText(/Deactivated on/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export organization data' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Reactivate Kora Studio' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivate organization' }));
  expect(await screen.findByText(/Kora Studio is active again\. Your paid period had ended, so HR moved to HR Free\./)).toBeInTheDocument();
  expect(posts.at(-1)?.url).toBe('organizations/a/reactivate');
  expect(await screen.findByRole('region', { name: 'Danger zone' })).toBeInTheDocument();
});

it('members and administrators see no danger zone', async () => {
  KORA.membership_role = 'admin';
  try {
    show();
    expect(await screen.findByRole('heading', { name: 'Organization details' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Danger zone' })).not.toBeInTheDocument();
  } finally { KORA.membership_role = 'owner'; }
});

it('deleting needs the organization deactivated first, then the phrase and the emailed code', async () => {
  show();
  const zone = await screen.findByRole('region', { name: 'Danger zone' });
  expect(within(zone).getByRole('button', { name: 'Delete organization' })).toBeDisabled();
  expect(within(zone).getByText(/Deactivate it first/)).toBeInTheDocument();

  status = 'deactivated';
  cleanup(); show();
  const section = await screen.findByRole('region', { name: 'Delete organization' });
  fireEvent.click(within(section).getByRole('button', { name: 'Delete organization' }));
  const phrase = screen.getByRole('alertdialog');
  expect(within(phrase).getByText(/Billing records are kept/)).toBeInTheDocument();
  fireEvent.change(within(phrase).getByLabelText(/To confirm, type/), { target: { value: 'delete kora-studio' } });
  fireEvent.click(within(phrase).getByRole('button', { name: 'Email me a code' }));
  const code = await screen.findByLabelText('Confirmation code');
  expect(screen.getByText(/We emailed a six-digit code to ada@example.test/)).toBeInTheDocument();
  expect(posts.at(-1)).toEqual({ url: 'organizations/a/deletion-code', data: { confirmation: 'delete kora-studio' } });
  fireEvent.change(code, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete organization' }));
  expect(await screen.findByText(/Kora Studio is deleted\. Its data will be erased on/)).toBeInTheDocument();
  expect(posts.at(-1)).toEqual({ url: 'organizations/a/delete', data: { confirmation: 'delete kora-studio', code: '123456' } });
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Kora Studio is deactivated' })).not.toBeInTheDocument());
});

it('a code sent less than a minute ago takes the owner straight to entering it', async () => {
  status = 'deactivated'; codeRecent = true;
  show();
  const section = await screen.findByRole('region', { name: 'Delete organization' });
  fireEvent.click(within(section).getByRole('button', { name: 'Delete organization' }));
  const phrase = screen.getByRole('alertdialog');
  fireEvent.change(within(phrase).getByLabelText(/To confirm, type/), { target: { value: 'delete kora-studio' } });
  fireEvent.click(within(phrase).getByRole('button', { name: 'Email me a code' }));
  expect(await screen.findByLabelText('Confirmation code')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Send a new code in (39|40)s/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(within(section).getByRole('button', { name: 'Delete organization' })).toHaveFocus());
});
