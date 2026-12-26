import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformPayroll, { type PayrollView } from './PlatformPayroll';
import PlatformWorkspace from './PlatformWorkspace';
import type { PlatformIdentity } from './PlatformApp';

let view: PayrollView, sent: { enabled: boolean; reason: string }[];
beforeEach(() => {
  api.setToken('payroll-manager'); sent = [];
  view = { enabled: false, updated_at: null, updated_by: null, provider: { configured: true, environment: 'live' } };
  api.api.defaults.adapter = async config => {
    if (config.url?.includes('payroll/')) return { config, data: { success: true, data: { applications: [], wallets: [], total: 0, counts: {} } }, status: 200, statusText: 'OK', headers: {} } as never;
    if (config.method === 'put') { const body = JSON.parse(config.data); sent.push(body); view = { ...view, enabled: body.enabled, updated_at: '2026-12-25T09:00:00Z', updated_by: 'Samira Bello' }; }
    return { config, data: { success: true, data: view }, status: 200, statusText: 'OK', headers: {} } as never;
  };
});
const show = (...permissions: string[]) => render(<PlatformPayroll identity={{ permissions: ['platform.payroll.read', ...permissions] } as unknown as PlatformIdentity} onAuthorizationChanged={() => {}} />);

it('shows viewers the switch, the Fairsure key and who changed it last, read-only', async () => {
  view = { enabled: true, updated_at: '2026-12-20T09:00:00Z', updated_by: 'Samira Bello', provider: { configured: false, environment: 'sandbox' } };
  show();
  const toggle = await screen.findByRole('switch', { name: 'Payroll on' });
  expect(toggle).toBeChecked(); expect(toggle).toBeDisabled();
  expect(screen.getByText('Key not set')).toBeInTheDocument(); expect(screen.getByText('Sandbox')).toBeInTheDocument();
  expect(screen.getByText('By Samira Bello')).toBeInTheDocument();
  expect(screen.getByText(/without a Fairsure key/)).toBeInTheDocument();
  expect(screen.getByRole('list')).toHaveTextContent('Staff can still see their payslips and saved bank details, but not change them.');
});
it('turns on with real money only after the launch list and a reason', async () => {
  show('platform.payroll.manage');
  fireEvent.click(await screen.findByRole('switch', { name: 'Payroll off' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Turn on payroll with real money' });
  expect(dialog).toHaveTextContent('cannot be called back');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Launch approved' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on with real money' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Confirm that the list is done');
  expect(within(dialog).getByRole('checkbox', { name: 'All of this is done' })).toHaveFocus();
  expect(sent).toEqual([]);
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'All of this is done' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on with real money' }));
  expect(await screen.findByRole('switch', { name: 'Payroll on' })).toBeChecked();
  expect(sent).toEqual([{ enabled: true, reason: 'Launch approved' }]);
  expect(screen.getByText('By Samira Bello')).toBeInTheDocument();
});
it('changes nothing when the dialog is cancelled, and asks for no launch list in sandbox', async () => {
  view.provider = { configured: false, environment: 'sandbox' };
  show('platform.payroll.manage');
  fireEvent.click(await screen.findByRole('switch', { name: 'Payroll off' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Turn on payroll' });
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(dialog).toHaveTextContent('Fairsure has no key on this server');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(screen.getByRole('switch', { name: 'Payroll off' })).not.toBeChecked(); expect(sent).toEqual([]);
});
it('retries a failed load', async () => {
  const working = api.api.defaults.adapter;
  api.api.defaults.adapter = async config => { throw { config, response: { status: 500, data: { message: 'Server unavailable' } } }; };
  show();
  expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent('Server unavailable');
  api.api.defaults.adapter = working;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('switch', { name: 'Payroll off' })).toBeInTheDocument();
});
it('has its own page beside AI for people who may see it, and none for others', async () => {
  window.history.replaceState({}, '', '/platform-admin.html?view=payroll');
  const identity = (...permissions: string[]) => ({ permissions }) as unknown as PlatformIdentity;
  const page = render(<PlatformWorkspace identity={identity('platform.ai.read', 'platform.payroll.read')} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('switch', { name: 'Payroll off' })).toBeDisabled();
  const links = within(screen.getByRole('navigation', { name: 'Platform administration' })).getAllByRole('link').map(link => link.textContent);
  expect(links.slice(links.indexOf('AI'))).toEqual(['AI', 'Payroll']);
  expect(screen.getByRole('link', { name: 'Payroll' })).toHaveAttribute('aria-current', 'page');
  page.unmount();
  render(<PlatformWorkspace identity={identity('platform.products.read')} onAuthorizationChanged={() => {}} />);
  expect(screen.queryByRole('link', { name: 'Payroll' })).not.toBeInTheDocument();
});
