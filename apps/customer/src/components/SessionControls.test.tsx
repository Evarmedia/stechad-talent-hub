import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
import SessionControls from './SessionControls';
it('lists devices and revokes a selected device only after confirmation', async () => {
  api.setToken('identity'); api.setOrganization('org-a');
  let removed = false;
  api.api.defaults.adapter = async config => {
    expect(config.headers['X-Organization-Id']).toBeUndefined();
    if (config.method === 'delete') { removed = true; return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { revoked: true, current_session: false } } }; }
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { current_session_id: 'here', sessions: [{ session_id: 'here', current: true, user_agent: 'This browser', auth_method: 'password' }, ...(!removed ? [{ session_id: 'other', current: false, user_agent: 'Other browser', auth_method: 'google' }] : [])] } } };
  };
  render(<><SessionControls /><Toaster /></>);
  const device = await screen.findByText('Other browser');
  fireEvent.click(within(device.closest('li')!).getByRole('button', { name: 'Revoke session' }));
  expect(removed).toBe(false);
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Revoke session' }));
  expect(await screen.findByText('Session revoked.')).toBeInTheDocument();
  expect(screen.queryByText('Other browser')).not.toBeInTheDocument();
  expect(api.getToken()).toBe('identity');
});

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const later = new Date(Date.now() + 30 * 86400000).toISOString();
const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const firefox = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
it('puts this device first, names browsers plainly and folds away old sessions', async () => {
  api.setToken('identity');
  const others = Array.from({ length: 7 }, (_, index) => ({ session_id: `o${index}`, current: false, user_agent: index === 0 ? iphone : firefox, auth_method: 'google', created_at: ago(600), last_seen_at: ago(index * 60 + 5), expires_at: later }));
  const old = Array.from({ length: 3 }, (_, index) => ({ session_id: `x${index}`, current: false, user_agent: chrome, auth_method: 'password', created_at: ago(9000), last_seen_at: ago(9000), expires_at: later, revoked_at: ago(8000) }));
  api.api.defaults.adapter = async config => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { current_session_id: 'here', sessions: [...old, ...others, { session_id: 'here', current: true, user_agent: chrome, auth_method: 'password', created_at: ago(30), last_seen_at: ago(0), expires_at: later }] } } });
  render(<><SessionControls /><Toaster /></>);
  const lists = await screen.findAllByRole('list');
  const first = within(lists[0]).getAllByRole('listitem')[0];
  expect(first).toHaveTextContent('Chrome on Windows'); expect(first).toHaveTextContent('This device'); expect(first).toHaveTextContent('Active now');
  expect(screen.getByText('Safari on iPhone')).toBeInTheDocument();
  expect(screen.getAllByText(/Firefox on Linux/)).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'Show 2 more devices' }));
  expect(screen.getAllByText(/Firefox on Linux/)).toHaveLength(6);
  expect(screen.getByText(/8 active/)).toBeInTheDocument();
  expect(screen.queryAllByText('Chrome on Windows')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Show 3 signed-out or expired sessions' }));
  expect(screen.getAllByText('Chrome on Windows')).toHaveLength(4);
});

it('clears the session history only after confirmation and keeps active devices', async () => {
  api.setToken('identity');
  const deleted: string[] = [];
  const here = { session_id: 'here', current: true, user_agent: chrome, auth_method: 'password', created_at: ago(30), last_seen_at: ago(0), expires_at: later };
  const old = { session_id: 'old', current: false, user_agent: firefox, auth_method: 'password', created_at: ago(9000), last_seen_at: ago(9000), expires_at: later, revoked_at: ago(8000) };
  api.api.defaults.adapter = async config => {
    if (config.method === 'delete') { deleted.push(config.url!); return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { cleared: 1 } } }; }
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: { current_session_id: 'here', sessions: deleted.length ? [here] : [here, old] } } };
  };
  render(<><SessionControls /><Toaster /></>);
  const show = await screen.findByRole('button', { name: 'Show 1 signed-out or expired session' });
  expect(screen.queryByRole('button', { name: 'Clear history' })).not.toBeInTheDocument();
  fireEvent.click(show);
  const clear = screen.getByRole('button', { name: 'Clear history' });
  clear.focus(); fireEvent.click(clear); // a real click focuses the button first
  const dialog = screen.getByRole('alertdialog', { name: 'Clear session history?' });
  expect(deleted).toEqual([]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Clear history' }));
  expect(await screen.findByText('Session history cleared.')).toBeInTheDocument();
  expect(deleted).toHaveLength(1); expect(deleted[0]).toMatch(/auth\/sessions\/?$/);
  expect(screen.queryByText('Firefox on Linux')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /signed-out/ })).not.toBeInTheDocument();
  expect(screen.getByText('Chrome on Windows')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh sessions' })).toHaveFocus());
});
