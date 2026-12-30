import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import api from '@stechad/platform-client/apiService';
import { Toaster } from '@stechad/ui/sonner';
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
  fireEvent.change(screen.getByLabelText(/AI requests per organization a month/), { target: { value: '200' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Launch the Pro plan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toMatchObject({ plan_key: 'hr_pro', name: 'HR Pro', version: 1, features: { 'hr.ai': { enabled: true, included_units: 200, unit_amount_minor: 0 } } });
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
  expect(document.getElementById('plan-key')).toHaveTextContent('free');
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Rename the free plan' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toMatchObject({ plan_key: 'free', name: 'HR Starter', version: 2 });
});
const editable = (requests: { method?: string; url?: string; data?: Record<string, unknown> }[]) => {
  api.setToken('billing-operator');
  const pro = { ...plan, plan_id: 'p-pro', plan_key: 'pro', name: 'Pro', base_amount_minor: 300000, in_use: false };
  api.api.defaults.adapter = async config => {
    if (config.method !== 'get') requests.push({ method: config.method, url: config.url, data: config.data ? JSON.parse(config.data) : undefined });
    return { config, data: { success: true, data: { plans: [{ ...plan, in_use: true }, pro], providers: [] } }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} />);
};

it('renames a version in use without sending any other term', async () => {
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = []; editable(requests);
  for (const button of await screen.findAllByRole('button', { name: /v1 · 1 version/ })) fireEvent.click(button);
  expect(screen.queryByRole('button', { name: 'Delete HR Free version 1' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit HR Free version 1' }));
  expect(screen.getByText(/only its name can change/)).toBeInTheDocument();
  expect(screen.getByLabelText('Monthly base price (kobo)')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'HR Starter' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Clearer name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save plan version' }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]).toEqual({ method: 'put', url: 'platform/billing/plans/p-free', data: { name: 'HR Starter', reason: 'Clearer name' } });
});

it('corrects or deletes a version nothing has used', async () => {
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = []; editable(requests);
  for (const button of await screen.findAllByRole('button', { name: /v1 · 1 version/ })) fireEvent.click(button);
  expect(screen.getByText('Not used yet')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit Pro version 1' }));
  expect(screen.getByLabelText('Version')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Monthly base price (kobo)'), { target: { value: '350000' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fix the price' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save plan version' }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]).toMatchObject({ method: 'put', url: 'platform/billing/plans/p-pro', data: { base_amount_minor: 350000, name: 'Pro', reason: 'Fix the price' } });
  expect(requests[0].data).not.toHaveProperty('plan_key'); expect(requests[0].data).not.toHaveProperty('version');

  fireEvent.click(await screen.findByRole('button', { name: 'Delete Pro version 1' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Never used' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete plan version' }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[1]).toEqual({ method: 'delete', url: 'platform/billing/plans/p-pro', data: { reason: 'Never used' } });
});

it('keeps payroll, talent pages and AI in a new version of a paid plan that never mentioned them, and off in one of the free plan', async () => {
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = []; editable(requests);
  const box = (feature: string) => within(screen.getByRole('group', { name: feature })).getByRole('checkbox');
  const publish = async (name: string) => {
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: `New ${name}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    return requests.at(-1)?.data as { plan_key: string; features: Record<string, unknown> };
  };
  const feature = (enabled: boolean) => ({ enabled, included_units: null, hard_limit: null, unit_amount_minor: 0 });
  fireEvent.click(await screen.findByRole('button', { name: 'New version of Pro' }));
  expect(box('Payroll')).toBeChecked(); expect(box('Talent page')).toBeChecked();
  const pro = await publish('Pro');
  expect(pro).toMatchObject({ plan_key: 'pro', features: { 'hr.payroll': feature(true), 'hr.talent_page': feature(true), 'hr.ai': feature(true) } });
  // Every feature the server knows, because it saves a missing one as off.
  expect(Object.keys(pro.features).sort()).toEqual(['hr.ai', 'hr.analytics', 'hr.chat', 'hr.core', 'hr.payroll', 'hr.performance', 'hr.projects', 'hr.recruitment', 'hr.talent_page']);

  fireEvent.click(await screen.findByRole('button', { name: 'New version of HR Free' }));
  expect(box('Payroll')).not.toBeChecked(); expect(box('Payroll')).toBeDisabled(); expect(box('AI features')).not.toBeChecked(); expect(box('AI features')).toBeEnabled();
  expect(box('Talent page')).not.toBeChecked(); expect(box('Talent page')).toBeEnabled();
  expect(await publish('Free')).toMatchObject({ plan_key: 'free', features: { 'hr.payroll': feature(false), 'hr.talent_page': feature(false), 'hr.ai': feature(false) } });
});

it('leaves payroll off in a new version when the saved plan says so, and off a first plan named Free', async () => {
  api.setToken('billing-operator'); let sent: { features: Record<string, { enabled: boolean }> } | undefined;
  const pro = { ...plan, plan_id: 'p-pro', plan_key: 'pro', name: 'Pro', base_amount_minor: 300000, features: { ...plan.features, 'hr.payroll': { enabled: false, included_units: null, hard_limit: null, unit_amount_minor: 0 } } };
  api.api.defaults.adapter = async config => { if (config.method === 'post') sent = JSON.parse(config.data); return { config, data: { success: true, data: { plans: [pro], providers: [] } }, status: 200, statusText: 'OK', headers: {} }; };
  render(<PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} />);
  const publish = async () => { sent = undefined; fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Reviewed' } }); fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' })); await waitFor(() => expect(sent).toBeDefined()); await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()); return sent!.features; };
  fireEvent.click(await screen.findByRole('button', { name: 'New version of Pro' }));
  expect((await publish())['hr.payroll'].enabled).toBe(false);
  fireEvent.click(await screen.findByRole('button', { name: 'Publish a new plan' }));
  fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'Free' } }); fireEvent.click(within(screen.getByRole('group', { name: 'AI features' })).getByRole('checkbox'));
  const features = await publish();
  expect(features['hr.payroll'].enabled).toBe(false); expect(features['hr.ai'].enabled).toBe(false); expect(features['hr.projects'].enabled).toBe(true);
});

it('puts AI on the free plan only with a monthly limit, starting at 20', async () => {
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = []; editable(requests);
  fireEvent.click(await screen.findByRole('button', { name: 'New version of HR Free' }));
  const ai = within(screen.getByRole('group', { name: 'AI features' })), limit = ai.getByLabelText('AI requests per organization a month (needed on the free plan)');
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'AI on Free' } }); fireEvent.click(ai.getByRole('checkbox')); expect(limit).toHaveValue(20);
  for (const value of ['', '0']) {
    fireEvent.change(limit, { target: { value } }); fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
    expect(ai.getByRole('alert')).toHaveTextContent('needs a monthly limit'); expect(limit).toHaveFocus();
  }
  expect(requests.filter(request => request.method === 'post')).toEqual([]);
  fireEvent.change(limit, { target: { value: '15' } }); fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' }));
  await waitFor(() => expect(requests.at(-1)?.data).toMatchObject({ plan_key: 'free', features: { 'hr.ai': { enabled: true, included_units: 15, hard_limit: null, unit_amount_minor: 0 } } }));
});

it('prices payroll for each person paid, without a hard limit, and never on the free plan', async () => {
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = []; editable(requests);
  const publish = async () => { fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Payroll price' } }); fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' })); await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()); return (requests.at(-1)!.data as { features: Record<string, unknown> }).features['hr.payroll']; };
  fireEvent.click(await screen.findByRole('button', { name: 'New version of Pro' }));
  const payroll = screen.getByRole('group', { name: 'Payroll' });
  expect(within(payroll).getAllByRole('spinbutton')).toHaveLength(2); expect(within(payroll).queryByLabelText(/limit/)).not.toBeInTheDocument();
  fireEvent.change(within(payroll).getByLabelText('Price per person paid (kobo)'), { target: { value: '20000' } }); fireEvent.change(within(payroll).getByLabelText(/^People included each month/), { target: { value: '20' } });
  expect(await publish()).toEqual({ enabled: true, included_units: 20, hard_limit: null, unit_amount_minor: 20000 });
  fireEvent.click(await screen.findByRole('button', { name: 'New version of HR Free' })); expect(within(screen.getByRole('group', { name: 'Payroll' })).queryByRole('spinbutton')).not.toBeInTheDocument(); expect(await publish()).toMatchObject({ enabled: false, unit_amount_minor: 0 });
});
it('keeps the payroll price of the saved plan in a new version that never touched it, and drops one typed for a plan then named Free', async () => {
  api.setToken('billing-operator'); let sent: { features: Record<string, unknown> } | undefined; const price = { enabled: true, included_units: 20, hard_limit: null, unit_amount_minor: 20000 };
  const pro = { ...plan, plan_id: 'p-pro', plan_key: 'pro', name: 'Pro', base_amount_minor: 300000, features: { ...plan.features, 'hr.payroll': price } };
  api.api.defaults.adapter = async config => { if (config.method === 'post') sent = JSON.parse(config.data); return { config, data: { success: true, data: { plans: [pro], providers: [] } }, status: 200, statusText: 'OK', headers: {} }; };
  render(<PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} />);
  const publish = async () => { sent = undefined; fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Reviewed' } }); fireEvent.click(screen.getByRole('button', { name: 'Publish plan version' })); await waitFor(() => expect(sent).toBeDefined()); await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()); return sent!.features['hr.payroll']; };
  fireEvent.click(await screen.findByRole('button', { name: 'New version of Pro' })); expect(await publish()).toEqual(price);
  fireEvent.click(await screen.findByRole('button', { name: 'Publish a new plan' })); fireEvent.change(screen.getByLabelText('Price per person paid (kobo)'), { target: { value: '500' } }); fireEvent.change(screen.getByLabelText('Plan name'), { target: { value: 'Free' } }); fireEvent.click(within(screen.getByRole('group', { name: 'AI features' })).getByRole('checkbox'));
  expect(await publish()).toEqual({ enabled: false, included_units: null, hard_limit: null, unit_amount_minor: 0 });
});

it('previews a plan move, schedules it with a reason, and cancels it', async () => {
  api.setToken('billing-operator');
  const requests: { method?: string; url?: string; data?: Record<string, unknown> }[] = [];
  const v1 = { ...plan, plan_id: 'p-free-1', available: false, in_use: true }, v2 = { ...plan, plan_id: 'p-free-2', version: 2, in_use: true, moving_here: 1 };
  const preview = { notice_days: 30, not_before: '2027-01-13T00:00:00Z', scheduled: 0, moving: [{ organization_id: 'o1', organization_name: 'Acme', from_version: 1, seats: 5, price_from: 0, price_to: 0 }], skipped: [{ organization_id: 'o2', organization_name: 'Beta', from_version: 1, reason: 'own_change' }] };
  api.api.defaults.adapter = async config => {
    if (config.method !== 'get') requests.push({ method: config.method, url: config.url, data: config.data ? JSON.parse(config.data) : undefined });
    const data = config.url?.endsWith('/move') && config.method === 'get' ? preview : config.url?.endsWith('/move') && config.method === 'post' ? { scheduled: 1 } : { plans: [v2, v1], providers: [] };
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<><Toaster /><PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.manage'])} onAuthorizationChanged={() => {}} /></>);
  fireEvent.click(await screen.findByRole('button', { name: /v2 · 2 versions/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Move subscribers to HR Free version 2' }));
  expect(await screen.findByText(/1 organization moves at their first renewal on or after Jan 13, 2027 \(30 days’ notice\)/)).toBeInTheDocument();
  expect(screen.getByText('Has its own scheduled plan change')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Retire version 1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Schedule plan move' }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]).toEqual({ method: 'post', url: expect.stringMatching(/platform\/billing\/plans\/p-free-2\/move$/), data: { reason: 'Retire version 1' } });
  expect(await screen.findByText('1 organization will move at renewal.')).toBeInTheDocument();

  fireEvent.click(await screen.findByRole('button', { name: 'Cancel the move to HR Free version 2' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Changed our mind' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel plan move' }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[1]).toEqual({ method: 'delete', url: 'platform/billing/plans/p-free-2/move', data: { reason: 'Changed our mind' } });
});

it('puts an organization on Preserved legacy HR with a reason and toasts the result', async () => {
  const organizationId = '11111111-2222-4333-8444-555555555555', puts: { url?: string; data: unknown }[] = [];
  const legacy = { ...plan, plan_id: 'p-legacy', plan_key: 'legacy', name: 'Preserved legacy HR', visibility: 'internal', max_seats: null };
  let onLegacy = false; const lookups: unknown[] = [];
  window.history.replaceState({}, '', '/platform-admin.html?view=billing');
  api.setToken('billing-operator');
  api.api.defaults.adapter = async config => {
    const reply = (data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} });
    if (config.method === 'put') { puts.push({ url: config.url, data: JSON.parse(config.data) }); onLegacy = true; return reply({ legacy: true }); }
    if (config.url === '/platform/organizations') { lookups.push(config.params); return reply({ organizations: [{ organization_id: organizationId, name: 'Acme Logistics', slug: 'acme', status: 'active' }], pagination: {} }); }
    if (config.url === `/platform/organizations/${organizationId}/billing`) return reply({ subscriptions: [{ subscription_id: 's1', product_key: 'hr', plan: onLegacy ? legacy : plan, status: 'active', stored_status: 'active', seats_used: 3, seat_quantity: onLegacy ? null : 5, period_end: '2027-01-01T00:00:00Z', auto_renew: false, pending_plan: null, pending_seat_quantity: null }], invoices: [], payments: [], history: [] });
    return reply({ plans: [], providers: [] });
  };
  render(<><PlatformBilling identity={identity(['platform.billing.read', 'platform.billing.provision'])} onAuthorizationChanged={() => {}} /><Toaster /></>);
  const picker = screen.getByRole('combobox', { name: 'Organization' });
  fireEvent.focus(picker); fireEvent.change(picker, { target: { value: 'acme' } });
  fireEvent.mouseDown(await screen.findByRole('option', { name: /Acme Logistics/ }));
  expect(lookups).toContainEqual({ limit: 10, search: 'acme' });
  expect(window.location.search).toContain(`organization=${organizationId}`);
  expect(await screen.findByText('3 of 5 used')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Put on Preserved legacy HR' }));
  expect(screen.getByText(/Acme Logistics moves to Preserved legacy HR now/)).toBeInTheDocument();
  expect(screen.getByText(/Paid time left on the current plan is dropped/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Founding customer' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm legacy plan' }));
  expect(await screen.findByText('Organization moved to Preserved legacy HR.')).toBeInTheDocument();
  expect(puts).toEqual([{ url: `platform/organizations/${organizationId}/billing/products/hr/legacy`, data: { enabled: true, reason: 'Founding customer' } }]);
  expect(await screen.findByRole('button', { name: 'End Preserved legacy HR' })).toBeInTheDocument();
  expect(screen.getByText('Legacy')).toBeInTheDocument(); expect(screen.getByText('3 used · unlimited')).toBeInTheDocument();
});
it('reopens the organization named in the address and hides access controls from viewers', async () => {
  const organizationId = '11111111-2222-4333-8444-555555555555', lookups: unknown[] = [];
  window.history.replaceState({}, '', `/platform-admin.html?view=billing&organization=${organizationId}`);
  api.setToken('billing-viewer');
  api.api.defaults.adapter = async config => {
    const reply = (data: unknown) => ({ config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} });
    if (config.url === '/platform/organizations') { lookups.push(config.params); return reply({ organizations: [{ organization_id: organizationId, name: 'Acme Logistics', slug: 'acme', status: 'suspended' }], pagination: {} }); }
    if (config.url === `/platform/organizations/${organizationId}/billing`) return reply({ subscriptions: [{ subscription_id: 's1', product_key: 'hr', plan, status: 'trialing', stored_status: 'trialing', seats_used: 2, seat_quantity: 5, period_end: '2027-01-01T00:00:00Z', trial_end: '2099-01-01T00:00:00Z', auto_renew: false, pending_plan: null, pending_seat_quantity: null }], invoices: [{ invoice_id: 'i1', product_key: 'hr', purpose: 'checkout', status: 'paid', amount_minor: 2500000, currency: 'NGN', period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', lines: [], plan_snapshot: plan, paid_at: null }], payments: [], history: [] });
    return reply({ plans: [], providers: [] });
  };
  render(<PlatformBilling identity={identity(['platform.billing.read'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText('2 of 5 used')).toBeInTheDocument();
  expect(lookups).toEqual([{ limit: 10, organization_id: organizationId }]);
  expect(screen.getByText('Acme Logistics')).toBeInTheDocument(); expect(screen.getByText('suspended')).toBeInTheDocument();
  expect(screen.getByText('Trial ends')).toBeInTheDocument(); expect(screen.getByText('₦25,000.00')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Preserved legacy HR|Suspend subscription/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Change organization' }));
  expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveFocus();
  expect(window.location.search).not.toContain('organization=');
});
it('shows someone who may only view plans the plan list, and asks for nothing about providers or customers', async () => {
  api.setToken('sales'); const asked: string[] = [];
  window.history.replaceState({}, '', '/platform-admin.html?view=billing&organization=3f2a9c1e-7b4d-4e2a-9c1f-0a1b2c3d4e5f');
  api.api.defaults.adapter = async config => { asked.push(config.url || ''); return { config, data: { success: true, data: { plans: [plan] } }, status: 200, statusText: 'OK', headers: {} }; };
  render(<PlatformBilling identity={identity(['platform.plans.read'])} onAuthorizationChanged={() => {}} />);
  expect(await screen.findByText('HR Free')).toBeInTheDocument(); expect(screen.getByRole('heading', { name: 'Plans and prices' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Organization billing' })).not.toBeInTheDocument(); expect(asked).toEqual(['/platform/billing/plans']);
  window.history.replaceState({}, '', '/platform-admin.html');
});
