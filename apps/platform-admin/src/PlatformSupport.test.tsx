import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformSupport, { type SupportGrant } from './PlatformSupport';
import type { PlatformIdentity } from './PlatformApp';

const identity = (permissions: string[]): PlatformIdentity => ({ user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions, mfa: { enrolled: true, verified: true, assurance_expires_at: null }, requires_mfa_enrollment: false });
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} }) as never;
const organizationId = '11111111-2222-4333-8444-555555555555';
const grant = (status: SupportGrant['status']): SupportGrant => ({ grant_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', organization_id: organizationId, reason: 'Ticket 42: payroll export', duration_minutes: 30, status, requested_at: '2026-12-11T10:00:00Z', decided_at: null, expires_at: '2026-12-11T10:30:00Z', ended_at: null, organization: { organization_id: organizationId, name: 'Acme', slug: 'acme' } });

it('shows grants read-only to support viewers', async () => {
  window.history.replaceState({}, '', `/platform-admin.html?view=support&organization=${organizationId}`); // They may not look organizations up.
  api.setToken('support-viewer');
  api.api.defaults.adapter = async config => { expect(config.url).toBe('/platform/support-access'); return ok(config, { grants: [grant('active')] }); };
  render(<PlatformSupport identity={identity(['platform.support.read'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'Acme · active' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request access' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'People' })).not.toBeInTheDocument();
  window.history.replaceState({}, '', '/platform-admin.html');
});

it('validates and sends a request with a reason, then reads an approved resource', async () => {
  api.setToken('support-operator');
  const posted: unknown[] = []; let grants: SupportGrant[] = [];
  api.api.defaults.adapter = async config => {
    if (config.method?.toLowerCase() === 'post') { expect(config.url).toBe(`/platform/organizations/${organizationId}/support-access`); posted.push(JSON.parse(config.data)); grants = [grant('active')]; return ok(config, { grant: grants[0] }); }
    if (config.url === '/platform/organizations') return ok(config, { organizations: [{ organization_id: organizationId, name: 'Acme', slug: 'acme', status: 'active' }], pagination: {} });
    if (config.url?.endsWith('/people')) return ok(config, { grant: grants[0], resource: 'people', data: { people: [{ user: { email: 'ada@acme.test' } }] } });
    return ok(config, { grants });
  };
  render(<PlatformSupport identity={identity(['platform.support.read', 'platform.support.request'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText('You have no support access requests.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Request access' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Choose an organization.'); expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveFocus();
  fireEvent.focus(screen.getByRole('combobox', { name: 'Organization' }));
  fireEvent.keyDown(await screen.findByRole('combobox', { name: 'Organization' }), { key: 'ArrowDown' });
  await screen.findByRole('option', { name: /Acme/ });
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Organization' }), { key: 'Enter' });
  expect(await screen.findByText('acme')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Minutes (15–60)'), { target: { value: '30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Request access' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Ticket 42: payroll export' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send request' }));
  await waitFor(() => expect(posted).toEqual([{ reason: 'Ticket 42: payroll export', duration_minutes: 30 }]));
  fireEvent.click(await screen.findByRole('button', { name: 'People' }));
  expect(await screen.findByText(/ada@acme\.test/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'End access now' })).toBeInTheDocument();
});
