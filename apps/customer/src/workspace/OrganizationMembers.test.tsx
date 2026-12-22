import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuthContext';
import api from '@stechad/platform-client/apiService';
import OrganizationBoundary from '../components/OrganizationBoundary';
import OrganizationSettings from './OrganizationSettings';

const KORA = { organization_id: 'a', name: 'Kora Studio', slug: 'kora-studio', membership_role: 'owner', status: 'active' };
const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
beforeEach(() => {
  sessionStorage.clear(); api.setToken('identity');
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, '');
    if (url === 'organizations/a') return reply(config, { organization: KORA, can_manage: true });
    // A deleted account's membership arrives without its user (older servers sent these).
    if (url === 'organizations/a/members') return reply(config, { members: [
      { membership_id: 'm1', user_id: 'u1', status: 'active', membership_role: 'owner', user: { email: 'ada@example.test', first_name: 'Ada' } },
      { membership_id: 'm2', user_id: 'u2', status: 'removed', membership_role: 'member', user: null },
    ] });
    if (url.endsWith('/ai')) return reply(config, { enabled: true, can_manage: true, platform_enabled: true, spend_paused: false, included: true, allowance: null });
    if (url.endsWith('/join-code')) return reply(config, { enabled: false, code: null });
    if (url.endsWith('/join-requests')) return reply(config, { requests: [] });
    return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: 'admin', effective_permissions: [] }, organizations: [KORA], active_organization_id: 'a', features: [] });
  };
});

it('a member without a user (deleted account) does not blank the members page', async () => {
  render(<MemoryRouter initialEntries={['/organization/members']}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes><Route path="/organization/members" element={<OrganizationSettings section="members" />} /></Routes></OrganizationBoundary></AuthProvider></QueryClientProvider></MemoryRouter>);
  expect(await screen.findByRole('table', { name: 'Organization members' })).toBeTruthy();
  expect(screen.getAllByText('ada@example.test').length).toBeGreaterThan(0);
  expect(screen.getAllByRole('row')).toHaveLength(2); // header + Ada; the deleted account is left out
});
