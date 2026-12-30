import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformHolidays from './PlatformHolidays';
import type { PlatformIdentity } from './PlatformApp';

const view = { today: '2026-12-30', holidays: [{ holiday_id: 'n', name: "New Year's Day", date: '2027-01-01', expected: false, organizations: 7 }, { holiday_id: 'e', name: 'Eid-el-Fitr', date: '2027-03-10', expected: true, organizations: 6 }] };
const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} });
const show = (...permissions: string[]) => {
  const sent: [string, string, unknown][] = []; api.setToken('holidays');
  api.api.defaults.adapter = async config => { if (config.method !== 'get') sent.push([config.method!, config.url!, config.data && JSON.parse(config.data)]); return ok(config, view) as never; };
  render(<PlatformHolidays identity={{ permissions } as unknown as PlatformIdentity} onAuthorizationChanged={() => {}} />); return sent;
};
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('only shows the calendar without platform.holidays.manage', async () => {
  show('platform.holidays.read');
  expect(await screen.findByText('6 organizations')).toBeInTheDocument(); expect(screen.getByText('Only a platform super admin can change them.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^(Add|Edit|Remove|Confirm)/ })).not.toBeInTheDocument();
});
it('confirms, adds and removes a day', async () => {
  const sent = show('platform.holidays.read', 'platform.holidays.manage'); await screen.findByText('6 organizations');
  click('Confirm Eid-el-Fitr'); const dialog = screen.getByRole('alertdialog'); expect(dialog).toHaveTextContent('This changes it in 6 organizations.');
  expect(within(dialog).getByRole('checkbox')).toBeChecked(); fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-03-09' } }); click('Save changes');
  await waitFor(() => expect(sent).toEqual([['patch', '/platform/holidays/e', { name: 'Eid-el-Fitr', date: '2027-03-09', expected: false }]]));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  click('Add holiday'); click('Add for every organization'); expect(screen.getByRole('alert')).toHaveTextContent('Enter a name.');
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Declared day' } }); fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-03-15' } }); click('Add for every organization');
  await waitFor(() => expect(sent[1]).toEqual(['post', '/platform/holidays', { name: 'Declared day', date: '2027-03-15', expected: false }]));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  click("Remove New Year's Day"); click('Remove holiday'); await waitFor(() => expect(sent[2]).toEqual(['delete', '/platform/holidays/n', undefined]));
});
