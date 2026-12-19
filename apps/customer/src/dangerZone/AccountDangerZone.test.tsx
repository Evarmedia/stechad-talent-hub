import axios, { type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AuthProvider } from '../hooks/useAuthContext';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import AccountDangerZone from './AccountDangerZone';

const KORA = { organization_id: 'a', name: 'Kora Studio', slug: 'kora-studio', status: 'active' };
let blocking: typeof KORA[] = [];
const posts: { url: string; data: unknown }[] = [];
const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
beforeEach(() => {
  sessionStorage.clear(); api.setToken('identity'); blocking = []; posts.length = 0;
  // Signing out asks the server to revoke the (already ended) session through bare axios.
  axios.defaults.adapter = async (config: InternalAxiosRequestConfig) => reply(config, {});
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, '');
    if (config.method === 'post') {
      posts.push({ url, data: JSON.parse(String(config.data || '{}')) });
      if (url === 'account/deletion-code') return reply(config, { expires_at: '2026-12-19T10:10:00Z', email: 'ada@example.test' });
      if (url === 'account/delete') return reply(config, { account: { deleted: true, purge_after: '2027-01-18T10:00:00Z' } });
      return reply(config, {});
    }
    if (url === 'account/deletion') return reply(config, { phrase: 'delete my account', purge_days: 30, leaving: [KORA], blocking, platform_staff: false });
    return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: null, effective_permissions: [] }, organizations: [], active_organization_id: null, features: [] });
  };
});
const show = () => render(<MemoryRouter><AuthProvider><AccountDangerZone /></AuthProvider><Toaster /></MemoryRouter>);

it('the only owner of an organization sees why they cannot delete their account yet', async () => {
  blocking = [KORA];
  show();
  expect(await screen.findByText(/You're the only owner of Kora Studio/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete account' })).toBeDisabled();
});

it('deletes the account after the phrase and the emailed code, then signs out', async () => {
  show();
  const zone = screen.getByRole('region', { name: 'Danger zone' });
  const start = within(zone).getByRole('button', { name: 'Delete account' });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  const phrase = screen.getByRole('alertdialog');
  expect(within(phrase).getByText(/leave Kora Studio at once/)).toBeInTheDocument();
  expect(within(phrase).getByText(/shown as "Deleted user"/)).toBeInTheDocument();
  fireEvent.change(within(phrase).getByLabelText(/To confirm, type/), { target: { value: 'Delete my account' } });
  fireEvent.click(within(phrase).getByRole('button', { name: 'Email me a code' }));
  const code = await screen.findByLabelText('Confirmation code');
  expect(posts.at(-1)).toEqual({ url: 'account/deletion-code', data: { confirmation: 'Delete my account' } });
  fireEvent.change(code, { target: { value: '123456' } });
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete account' }));
  expect(await screen.findByText(/Your account is deleted\. Your data will be erased on/)).toBeInTheDocument();
  expect(posts.find((post) => post.url === 'account/delete')).toEqual({ url: 'account/delete', data: { confirmation: 'Delete my account', code: '123456' } });
});
