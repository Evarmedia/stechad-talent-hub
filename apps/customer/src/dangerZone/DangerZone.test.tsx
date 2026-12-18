import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuthContext';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import OrganizationBoundary from '../components/OrganizationBoundary';
import OrganizationSettings from '../workspace/OrganizationSettings';

const KORA = { organization_id: 'a', name: 'Kora Studio', slug: 'kora-studio', membership_role: 'owner' };
let status = 'active';
const posts: { url: string; data: unknown }[] = [];
const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
beforeEach(() => {
  sessionStorage.clear(); api.setToken('identity'); status = 'active'; posts.length = 0;
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, '');
    if (config.method === 'post') {
      posts.push({ url, data: JSON.parse(String(config.data || '{}')) });
      if (url.endsWith('/deactivate')) status = 'deactivated';
      if (url.endsWith('/reactivate')) { status = 'active'; return reply(config, { organization: { ...KORA, status }, plan: 'moved_to_free' }); }
      return reply(config, { organization: { ...KORA, status } });
    }
    if (url.endsWith('/exports')) return reply(config, { exports: [], next_request_at: null });
    if (url === 'organizations/a') return reply(config, { organization: { ...KORA, status }, can_manage: true });
    const organization = { ...KORA, status, deactivated_at: status === 'deactivated' ? '2026-12-19T10:00:00Z' : null };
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
