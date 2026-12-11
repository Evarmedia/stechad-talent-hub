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
  expect(await screen.findByRole('alert')).toHaveTextContent('valid plan name'); expect(screen.getByLabelText('Plan name')).toHaveFocus();
});
const plan = { plan_id: 'p-free', product_key: 'hr', plan_key: 'free', version: 1, name: 'HR Free', currency: 'NGN', base_amount_minor: 0, seat_amount_minor: 0, included_seats: 5, max_seats: 5, trial_days: 14, grace_days: 7, features: Object.fromEntries(['hr.core', 'hr.projects', 'hr.recruitment', 'hr.performance', 'hr.analytics', 'hr.chat'].map(key => [key, { enabled: true, included_units: null, hard_limit: null, unit_amount_minor: 0 }])), visibility: 'public', available: true };
const showPlans = (posts: unknown[]) => {
  api.setToken('billing-operator');
  api.api.defaults.adapter = async config => {
    if (config.method === 'post') posts.push(JSON.parse(config.data));
    return { config, data: { success: true, data: { plans: [plan], providers: [] } }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} />);
};
it('generates the plan key from the plan name instead of asking for it', async () => {
  const posts: unknown[] = []; showPlans(posts);
  fireEvent.click(await screen.findByRole('button', { name: 'Publish a new plan' }));
  expect(screen.queryByRole('textbox', { name: 'Plan key' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'HR Pro' } });
  expect(screen.getByText('hr_pro')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Launch the Pro plan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toMatchObject({ plan_key: 'hr_pro', name: 'HR Pro', version: 1 });
});
it('refuses a new plan whose name matches an existing plan key', async () => {
  const posts: unknown[] = []; showPlans(posts);
  fireEvent.click(await screen.findByRole('button', { name: 'Publish a new plan' }));
  fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'Free' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Duplicate' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
  expect(posts).toHaveLength(0);
});
it('keeps the existing key when publishing a new version, even if the name changes', async () => {
  const posts: unknown[] = []; showPlans(posts);
  fireEvent.click(await screen.findByRole('button', { name: 'New version of HR Free' }));
  fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'HR Starter' } });
  expect(screen.getByText('free')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Rename the free plan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toMatchObject({ plan_key: 'free', name: 'HR Starter', version: 2 });
});
