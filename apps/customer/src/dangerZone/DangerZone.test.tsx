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
let status = 'active', codeRecent = false, wallet: object | null = null, refusal: { code: string; message: string; at?: string } | null = null;
const LUMA = { organization_id: 'b', name: 'Luma', slug: 'luma', status: 'active', membership_role: 'owner' };
let others: object[] = [];
const funded = { status: 'active', opened_at: null, frozen_at: null, account: { bank_name: 'Fairmoney MFB', account_number: '5012344471' }, tier: null, live: true, balance_minor: 12050000, spending: { restricted: false, limit_minor: null, explanation: null }, deposit_charge: { rate_bp: 100, cap_minor: 30000 }, transactions: [], total: 0, withdrawal_account: { bank_name: 'GTBank', account_number: '0123456789', account_name: 'KORA STUDIO LTD' } };
const refuse = (config: InternalAxiosRequestConfig, status: number, data: object) => Promise.reject(Object.assign(new Error('Refused'), { config, response: { config, status, statusText: '', headers: {}, data: { success: false, ...data } } }));
const posts: { url: string; data: unknown }[] = [];
const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } });
beforeEach(() => {
  sessionStorage.clear(); api.setToken('identity'); status = 'active'; codeRecent = false; posts.length = 0; wallet = refusal = null; others = [];
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = String(config.url).replace(/^\/+/, '');
    if (config.method === 'post') {
      posts.push({ url, data: JSON.parse(String(config.data || '{}')) });
      if (refusal && (refusal.at ? url.endsWith(refusal.at) : /(deactivate|delete)$/.test(url))) return refuse(config, 409, refusal);
      if (url.endsWith('/deactivate')) status = 'deactivated';
      if (url.endsWith('/deletion-code') && codeRecent) return Promise.reject(Object.assign(new Error('Too soon'), { config, response: { config, status: 429, statusText: 'Too Many Requests', headers: {}, data: { success: false, message: 'A code was just sent. Wait a minute before asking for another.', code: 'CONFIRMATION_CODE_RECENT', retry_at: new Date(Date.now() + 40_000).toISOString() } } }));
      if (url.endsWith('/deletion-code')) return reply(config, { expires_at: '2026-12-19T10:10:00Z', email: 'ada@example.test' });
      if (url.endsWith('/delete')) { status = 'archived'; return reply(config, { organization: { ...KORA, status, purge_after: '2027-01-18T10:00:00Z' } }); }
      if (url.endsWith('/reactivate')) { status = 'active'; return reply(config, { organization: { ...KORA, status }, plan: 'moved_to_free' }); }
      return reply(config, { organization: { ...KORA, status } });
    }
    if (url.endsWith('/payroll-wallet')) return wallet ? reply(config, wallet) : refuse(config, 404, { code: 'PAYROLL_WALLET_NOT_FOUND', message: 'No wallet' });
    if (url.endsWith('/withdrawals')) return reply(config, { withdrawals: [], total: 0 });
    if (url === 'organizations/b') return reply(config, { organization: LUMA, can_manage: true });
    if (url.endsWith('/exports')) return reply(config, { exports: [], next_request_at: null });
    if (url === 'organizations/a') return reply(config, { organization: { ...KORA, status }, can_manage: true });
    const organization = { ...KORA, status, deactivated_at: status === 'deactivated' ? '2026-12-19T10:00:00Z' : null };
    if (status === 'archived') return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: null, effective_permissions: [] }, organizations: [], active_organization_id: null, features: [] });
    return reply(config, { user: { user_id: 'u1', email: 'ada@example.test', role: status === 'active' ? 'admin' : null, effective_permissions: [] }, organizations: [organization, ...others], active_organization_id: others.length ? config.headers['X-Organization-Id'] || null : 'a', features: [] });
  };
});
const show = (address = '/organization/settings') => render(<MemoryRouter initialEntries={[address]}><QueryClientProvider client={new QueryClient()}><AuthProvider><OrganizationBoundary><Routes><Route path="/organization/settings" element={<OrganizationSettings />} /><Route path="/organization/billing" element={<h1>Billing</h1>} /></Routes></OrganizationBoundary></AuthProvider></QueryClientProvider><Toaster /></MemoryRouter>);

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

// ---- The payroll wallet, for owners without HR access ----
const walletHeading = () => screen.findByRole('heading', { name: 'Payroll wallet' });
it('gives owners the open wallet in Organization settings, and nobody else', async () => {
  wallet = funded; show();
  expect(await walletHeading()).toBeInTheDocument(); expect(screen.getByText('₦120,500.00')).toBeInTheDocument(); expect(await screen.findByRole('button', { name: 'Withdraw money' })).toBeInTheDocument();
  cleanup(); KORA.membership_role = 'admin';
  try {
    show(); expect(await screen.findByRole('heading', { name: 'Leave organization' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Payroll wallet' })).not.toBeInTheDocument();
  } finally { KORA.membership_role = 'owner'; }
});
it('opens the wallet a link names, also of a deactivated organization that is not selected yet', async () => {
  wallet = funded; status = 'deactivated'; others = [LUMA]; api.setOrganization('b');
  show('/organization/settings?organization=a#payroll-wallet');
  expect(await screen.findByRole('heading', { name: 'Kora Studio is deactivated' })).toBeInTheDocument();
  await waitFor(async () => expect(await walletHeading()).toHaveFocus()); expect(api.getOrganization()).toBe('a');
  // An organization that isn't theirs changes nothing, and their own wallet isn't presented as the one the link meant.
  cleanup(); api.setOrganization('b'); show('/organization/settings?organization=x#payroll-wallet');
  expect(await screen.findByText('Organization code: luma')).toBeInTheDocument(); expect(await walletHeading()).not.toHaveFocus(); expect(api.getOrganization()).toBe('b');
  expect(await screen.findByText("That link is for an organization you can't open with this account.")).toBeInTheDocument();
});
it.each([
  ['PAYROLL_PAYMENTS_UNFINISHED', 'A payroll payment of this organization is still being made. Wait until it is done, then try again.'],
  ['PAYROLL_WALLET_NOT_EMPTY', 'The payroll wallet still holds money. Withdraw it to your company account first.'],
  ['PAYROLL_PROVIDER_UNAVAILABLE', "We couldn't reach FairsurePay to check that the payroll wallet is empty. Try again in a minute."],
])('says why it can not be deactivated on %s, keeps the phrase and leads to the wallet', async (code, message) => {
  wallet = funded; refusal = { code, message }; show(); await walletHeading();
  fireEvent.click(within(screen.getByRole('region', { name: 'Danger zone' })).getByRole('button', { name: 'Deactivate organization' }));
  const dialog = screen.getByRole('alertdialog'); fireEvent.change(within(dialog).getByLabelText(/To confirm, type/), { target: { value: 'deactivate kora-studio' } });
  expect(within(dialog).queryByRole('button', { name: 'Go to the payroll wallet' })).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate organization' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(message); expect(within(dialog).getByLabelText(/To confirm, type/)).toHaveValue('deactivate kora-studio');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Go to the payroll wallet' }));
  await waitFor(async () => expect(await walletHeading()).toHaveFocus()); expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});
it('keeps the emailed code when deleting is refused because of the wallet', async () => {
  wallet = funded; status = 'deactivated'; refusal = { code: 'PAYROLL_WALLET_NOT_EMPTY', message: 'The payroll wallet still holds money. Withdraw it to your company account first.' }; show(); await walletHeading();
  fireEvent.click(screen.getByRole('button', { name: 'Delete organization' }));
  fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: 'delete kora-studio' } }); fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  const field = await screen.findByLabelText('Confirmation code'); fireEvent.change(field, { target: { value: '123456' } }); fireEvent.click(screen.getByRole('button', { name: 'Delete organization' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Withdraw it to your company account first.'); expect(field).toHaveValue('123456');
  fireEvent.click(screen.getByRole('button', { name: 'Go to the payroll wallet' })); await waitFor(async () => expect(await walletHeading()).toHaveFocus());
});
it('says that the wallet is not empty before a code is emailed, and leads there', async () => {
  wallet = funded; status = 'deactivated'; refusal = { code: 'PAYROLL_WALLET_NOT_EMPTY', message: 'The payroll wallet still holds money. Withdraw it to your company account first.', at: '/deletion-code' }; show(); await walletHeading();
  fireEvent.click(screen.getByRole('button', { name: 'Delete organization' })); const phrase = screen.getByRole('alertdialog');
  fireEvent.change(within(phrase).getByLabelText(/To confirm, type/), { target: { value: 'delete kora-studio' } }); fireEvent.click(within(phrase).getByRole('button', { name: 'Email me a code' }));
  expect(await within(phrase).findByRole('alert')).toHaveTextContent('Withdraw it to your company account first.'); expect(screen.queryByLabelText('Confirmation code')).not.toBeInTheDocument(); expect(within(phrase).getByLabelText(/To confirm, type/)).toHaveValue('delete kora-studio');
  fireEvent.click(within(phrase).getByRole('button', { name: 'Go to the payroll wallet' })); await waitFor(async () => expect(await walletHeading()).toHaveFocus());
});
it('drops the way to the wallet once a new try gets the code', async () => {
  wallet = funded; status = 'deactivated'; refusal = { code: 'PAYROLL_PROVIDER_UNAVAILABLE', message: 'Try again in a minute.', at: '/deletion-code' }; show(); await walletHeading();
  fireEvent.click(screen.getByRole('button', { name: 'Delete organization' })); fireEvent.change(screen.getByLabelText(/To confirm, type/), { target: { value: 'delete kora-studio' } }); fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  expect(await screen.findByRole('button', { name: 'Go to the payroll wallet' })).toBeInTheDocument(); refusal = null; fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  expect(await screen.findByLabelText('Confirmation code')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Go to the payroll wallet' })).not.toBeInTheDocument();
});
