import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import AccountsToWatch from './AccountsToWatch';

const ok = (config: unknown, data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} }) as never;

it('lists churn risks and upsell signals with their reasons, and shows a chosen organization', async () => {
  api.setToken('organizations-viewer');
  api.api.defaults.adapter = async config => { expect(config.url).toBe('/platform/accounts-to-watch'); return ok(config, {
    churn: [{ organization_id: 'a', name: 'Alpha Clinics', slug: 'alpha', reasons: ['Trial ends in 3 days', 'No one has signed in for 15 days'] }],
    upsell: [], checked_at: '2026-12-22T12:00:00Z',
  }); };
  const onShow = vi.fn();
  render(<AccountsToWatch onShow={onShow} onAuthorizationChanged={() => {}} />);
  const churn = await screen.findByRole('region', { name: 'Churn risk' });
  expect(within(churn).getByText('Trial ends in 3 days · No one has signed in for 15 days')).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'Upsell' })).getByText('No accounts near their plan limits.')).toBeInTheDocument();
  fireEvent.click(within(churn).getByRole('button', { name: 'Alpha Clinics' }));
  expect(onShow).toHaveBeenCalledWith('alpha');
});

it('shows the server\'s message when the check fails', async () => {
  api.setToken('organizations-viewer');
  api.api.defaults.adapter = async config => Promise.reject(Object.assign(new Error('Request failed'), { config, isAxiosError: true, response: { config, status: 500, statusText: 'Error', headers: {}, data: { success: false, message: 'Something went wrong' } } }));
  render(<AccountsToWatch onShow={() => {}} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
});
