import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformBilling from './PlatformBilling';
import type { PlatformIdentity } from '../PlatformApp';
const identity = (permissions: string[]): PlatformIdentity => ({ user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions, mfa: { enrolled: true, verified: true, assurance_expires_at: null }, requires_mfa_enrollment: false });
it('keeps metadata viewers read-only and uses platform requests without tenant headers', async () => {
  api.setToken('billing-operator'); api.setOrganization('selected-customer');
  api.api.defaults.adapter = async config => { if (config.url === '/platform/billing/providers') return { config, data: { success: true, data: { providers: [] } }, status: 200, statusText: 'OK', headers: {} }; expect(config.url).toBe('/platform/billing/plans'); expect(config.headers['X-Organization-Id']).toBeUndefined(); return { config, data: { success: true, data: { plans: [] } }, status: 200, statusText: 'OK', headers: {} }; };
  render(<PlatformBilling identity={identity(['platform.billing.read'])} onAuthorizationChanged={() => {}} />);
  await waitFor(() => expect(screen.queryByText('Loading billing plans…')).not.toBeInTheDocument());
  expect(screen.queryByRole('button', { name: 'Publish a new plan' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Platform billing' })).toBeInTheDocument();
});
it('requires valid plan fields before publishing and asks for an audit reason', async () => {
  api.setToken('billing-operator');
  api.api.defaults.adapter = async config => { expect(config.method).toBe('get'); return { config, data: { success: true, data: { plans: [], providers: [] } }, status: 200, statusText: 'OK', headers: {} }; };
  render(<PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Publish a new plan' }));
  expect(await screen.findByLabelText('Reason')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Publish reviewed commercial plan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('valid plan key'); expect(screen.getByLabelText('Plan key')).toHaveFocus();
});
