import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformRoles, { type PlatformRole } from './PlatformRoles';
import { toggle } from './rolePermissions';
import PlatformWorkspace from './PlatformWorkspace';
import type { PlatformIdentity } from './PlatformApp';

const identity = (permissions: string[]): PlatformIdentity => ({ user: { user_id: 'boss', email: 'boss@example.test' }, roles: [], permissions, mfa: { enrolled: true, verified: true, assurance_expires_at: null }, requires_mfa_enrollment: false });
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} }) as never;
const pages = [
  { page: 'Demo requests', permissions: [{ key: 'platform.sales.read', label: 'View requests' }, { key: 'platform.sales.manage', label: 'Update requests', needs: ['platform.sales.read'] }] },
  { page: 'Billing', permissions: [{ key: 'platform.billing.read', label: 'View billing', needs: ['platform.organizations.read'] }, { key: 'platform.billing.manage', label: 'Publish plans', needs: ['platform.billing.read'], warning: 'Changes what customers pay.' }] },
  { page: 'Organizations', permissions: [{ key: 'platform.organizations.read', label: 'View organizations' }] },
];
const role = (change: Partial<PlatformRole>): PlatformRole => ({ role_id: 'r', name: 'Role', permission_keys: [], holders: 0, locked: false, built_in: false, updated_at: '2026-12-30T10:00:00.000Z', ...change });
const roles = [
  role({ role_id: 'super', name: 'Platform super admin', permission_keys: pages.flatMap(page => page.permissions.map(each => each.key)), holders: 1, locked: true, built_in: true }),
  role({ role_id: 'sales', name: 'Platform sales', permission_keys: ['platform.sales.read', 'platform.sales.manage', 'platform.organizations.read'], holders: 2, built_in: true }),
  role({ role_id: 'finance', name: 'Finance', permission_keys: ['platform.organizations.read'] }),
  role({ role_id: 'desk', name: 'Desk', permission_keys: ['platform.sales.read'], holders: 1 }),
];
const show = (sent: unknown[] = [], permissions = ['platform.grants.read', 'platform.grants.manage']) => {
  api.setToken('boss');
  api.api.defaults.adapter = async config => { if (config.method !== 'get') sent.push([config.method, config.url, JSON.parse(config.data)]); return ok(config, { roles, pages }); };
  render(<PlatformRoles identity={identity(permissions)} onAuthorizationChanged={() => {}} />);
};
const say = (dialog: HTMLElement) => fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'New team' } });

it('ticks what a choice needs, and unticks what needs it', () => {
  expect(toggle(pages, [], 'platform.billing.manage', true).sort()).toEqual(['platform.billing.manage', 'platform.billing.read', 'platform.organizations.read']);
  expect(toggle(pages, ['platform.billing.manage', 'platform.billing.read', 'platform.organizations.read', 'platform.sales.read'], 'platform.organizations.read', false)).toEqual(['platform.sales.read']);
});

it('says what each role can do, and offers only what is possible for it', async () => {
  show();
  const row = async (name: string) => within((await screen.findByRole('heading', { name })).closest('li')!);
  const root = await row('Platform super admin'); expect(root.getByText('Always full access')).toBeInTheDocument(); expect(root.queryByRole('button')).not.toBeInTheDocument();
  const sales = await row('Platform sales'); expect(sales.getByText('Can change:').parentElement).toHaveTextContent('Can change: Demo requests'); expect(sales.getByText('Can only view:').parentElement).toHaveTextContent('Can only view: Organizations');
  expect(sales.getByText('2 people have this role')).toBeInTheDocument(); expect(sales.getByRole('button', { name: 'Edit Platform sales' })).toBeInTheDocument(); expect(sales.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  expect((await row('Finance')).getByRole('button', { name: 'Delete Finance' })).toBeInTheDocument();
  const desk = await row('Desk'); expect(desk.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument(); expect(desk.getByText(/Take it away from them to delete it/)).toBeInTheDocument();
});

it('creates a role, after asking for a name, a choice and a reason', async () => {
  const sent: unknown[] = []; show(sent);
  fireEvent.click(await screen.findByRole('button', { name: 'New role' }));
  const dialog = screen.getByRole('alertdialog'), create = () => fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));
  create(); expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter a role name'); expect(within(dialog).getByLabelText('Role name')).toHaveFocus();
  fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: ' Billing desk ' } });
  create(); expect(within(dialog).getByRole('alert')).toHaveTextContent('Tick at least one');
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Publish plans' }));
  expect(within(dialog).getByRole('checkbox', { name: 'Publish plans' })).toHaveAccessibleDescription('Changes what customers pay.');
  for (const name of ['View billing', 'View organizations']) expect(within(dialog).getByRole('checkbox', { name })).toBeChecked();
  say(dialog); create();
  await waitFor(() => expect(sent).toEqual([['post', '/platform/roles', { name: 'Billing desk', permission_keys: ['platform.billing.manage', 'platform.billing.read', 'platform.organizations.read'], reason: 'New team' }]]));
});

it('saves a change with the version it was read at, and deletes an unused role', async () => {
  const sent: unknown[] = []; show(sent);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Platform sales' }));
  let dialog = screen.getByRole('alertdialog'); expect(dialog).toHaveTextContent('2 people have this role. Your changes apply to them straight away.');
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'View requests' })); expect(within(dialog).getByRole('checkbox', { name: 'Update requests' })).not.toBeChecked();
  say(dialog); fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(sent).toEqual([['put', '/platform/roles/sales', { name: 'Platform sales', permission_keys: ['platform.organizations.read'], updated_at: '2026-12-30T10:00:00.000Z', reason: 'New team' }]]));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Delete Finance' })); dialog = screen.getByRole('alertdialog'); say(dialog); fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }));
  await waitFor(() => expect(sent[1]).toEqual(['delete', '/platform/roles/finance', { reason: 'New team' }]));
});

it('shows the newer version of a role after someone else changed it', async () => {
  api.setToken('boss'); const sent: string[] = []; let updated_at = '2026-12-30T10:00:00.000Z';
  api.api.defaults.adapter = async config => {
    if (config.method === 'get') return ok(config, { roles: [role({ name: 'Finance', permission_keys: ['platform.sales.read'], updated_at })], pages });
    sent.push(JSON.parse(config.data).updated_at); updated_at = '2026-12-30T11:00:00.000Z';
    if (sent.length === 1) throw Object.assign(new Error('changed'), { isAxiosError: true, config, response: { status: 409, data: { success: false, code: 'PLATFORM_ROLE_CHANGED', message: 'Someone else changed this role. Close this window and open it again' } } });
    return ok(config, {});
  };
  render(<PlatformRoles identity={identity(['platform.grants.read', 'platform.grants.manage'])} onAuthorizationChanged={() => {}} />);
  const change = async () => { fireEvent.click(await screen.findByRole('button', { name: 'Edit Finance' })); const dialog = screen.getByRole('alertdialog'); fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: 'Money' } }); say(dialog); fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' })); return dialog; };
  const dialog = await change(); expect(await within(dialog).findByText(/Someone else changed this role/)).toBeInTheDocument();
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled()); fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await change(); await waitFor(() => expect(sent).toEqual(['2026-12-30T10:00:00.000Z', '2026-12-30T11:00:00.000Z']));
});

it('gives sales three pages, opening on demo requests', async () => {
  window.history.replaceState({}, '', '/platform-admin.html'); api.setToken('sales'); const denied = vi.fn(), asked: string[] = [];
  api.api.defaults.adapter = async config => { asked.push(config.url || ''); return ok(config, { requests: [], total: 0, counts: {}, plans: [], churn: [], upsell: [], organizations: [], pagination: { total: 0, total_pages: 1 } }); };
  render(<PlatformWorkspace identity={identity(['platform.sales.read', 'platform.sales.manage', 'platform.plans.read', 'platform.organizations.read'])} onAuthorizationChanged={denied} />);
  expect(within(screen.getByRole('navigation', { name: 'Platform administration' })).getAllByRole('link').map(link => link.textContent)).toEqual(['Demo requests', 'Plans and prices', 'Organizations']);
  expect(await screen.findByRole('heading', { name: 'Demo requests' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Plans and prices' })); expect(await screen.findByRole('heading', { name: 'Plans and prices' })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Loading billing plans…')).not.toBeInTheDocument());
  expect(asked).toEqual(['/platform/sales/requests', '/platform/billing/plans']); expect(denied).not.toHaveBeenCalled();
});
