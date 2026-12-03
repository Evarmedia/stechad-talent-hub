import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import App from '../App';
import api from '@stechad/platform-client/apiService';
import type { BillingSummary, Plan } from '@stechad/platform-client/contracts/billing';
const features = { 'hr.core': { enabled: true, included_units: null, hard_limit: null, unit_amount_minor: 0 }, 'hr.projects': { enabled: true, included_units: 5, hard_limit: 10, unit_amount_minor: 100 } };
const paid: Plan = { plan_id: 'paid', product_key: 'hr', plan_key: 'pro', version: 1, name: 'HR Professional', currency: 'NGN', base_amount_minor: 100000, seat_amount_minor: 10000, included_seats: 3, max_seats: 20, trial_days: 14, grace_days: 7, features, visibility: 'public', available: true };
const free = { ...paid, plan_id: 'free', plan_key: 'free', name: 'HR Free', base_amount_minor: 0, seat_amount_minor: 0, included_seats: 5, max_seats: 5 };
const summary = (): BillingSummary => ({ subscriptions: [{ subscription_id: 'sub-a', product_key: 'hr', plan: free, status: 'active', stored_status: 'active', can_access: true, seat_quantity: 5, seats_used: 1, period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', trial_end: null, trial_used: false, grace_end: null, auto_renew: false, has_payment_method: false, cancel_at_period_end: false, pending_plan: null, pending_seat_quantity: null, usage: { period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', quantities: { 'hr.projects': 1 } } }], plans: [free, paid], providers: [{ provider_key: 'paystack', name: 'Paystack', mode: 'test', automatic_renewal_available: true }], account: { email: 'owner@example.test' }, invoices: [], payments: [], history: [] });
beforeEach(() => { window.history.replaceState({}, '', '/organization/billing'); sessionStorage.clear(); api.setToken('billing-owner'); api.setOrganization('a'); });
function transport(handler: (url: string, body: Record<string, unknown>, method: string) => unknown | Promise<unknown>) {
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/auth/me') data = { user: { user_id: 'owner', email: 'owner@example.test', role: null }, organizations: [{ organization_id: 'a', name: 'Alpha' }, { organization_id: 'b', name: 'Beta' }], active_organization_id: config.headers['X-Organization-Id'] || 'a' };
    else data = await handler(config.url || '', config.data ? JSON.parse(config.data) : {}, config.method || 'get');
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
}
it('opens billing without HR authority or requests and shows immutable plan and usage information', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); return summary(); });
  render(<App />);
  expect(await screen.findByText('1 active seats / 5 purchased seats')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Organization billing' })).toBeInTheDocument();
  expect(screen.getByText('HR projects created: 1 / 5 included')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Organization products' })).toBeInTheDocument();
});
it('reviews server prices before starting an explicit trial and sends no client price or usage values', async () => {
  const writes: string[] = [];
  transport((url, body) => {
    if (url === '/organizations/a/billing') return summary();
    writes.push(url);
    if (url.endsWith('/quote')) { expect(body).toEqual({ plan_id: 'paid', seats: 5 }); return { plan: paid, seats: 5, currency: 'NGN', amount_minor: 120000, lines: [{ kind: 'plan', description: 'HR Professional', quantity: 1, unit_amount_minor: 100000, amount_minor: 100000 }], effective_at: null, trial_available: true }; }
    if (url.endsWith('/trial')) { expect(body).toEqual({ plan_id: 'paid', seats: 5 }); return {}; }
    throw new Error(`Unexpected billing request ${url}`);
  });
  render(<App />); await screen.findByLabelText('HR plan');
  fireEvent.change(screen.getByLabelText('HR plan'), { target: { value: 'paid' } }); fireEvent.change(screen.getByLabelText('Product seats'), { target: { value: '5' } });
  expect(writes).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  const confirm = await screen.findByRole('button', { name: 'Start 14-day trial' });
  expect(writes).toEqual(['/organizations/a/billing/products/hr/quote']);
  expect(screen.getByRole('heading', { name: 'Confirm HR Professional' })).toBeInTheDocument();
  fireEvent.click(confirm); await waitFor(() => expect(writes[writes.length - 1]).toBe('/organizations/a/billing/products/hr/trial'));
});
it('keeps expired billing reachable and creates hosted checkout with explicit renewal consent', async () => {
  let checkoutBody: Record<string, unknown> | undefined;
  transport((url, body) => {
    if (url === '/organizations/a/billing') { const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], status: 'trial_expired', stored_status: 'trialing', can_access: false, trial_used: true }; return result; }
    if (url.endsWith('/quote')) return { plan: paid, seats: 5, currency: 'NGN', amount_minor: 120000, lines: [], effective_at: null, trial_available: false };
    if (url.endsWith('/checkout')) { checkoutBody = body; return { reference: 'stechad_test', status: 'pending', checkout_url: 'https://checkout.paystack.com/example', provider_key: 'paystack' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />); await screen.findByText(/Your records are retained/);
  fireEvent.change(screen.getByLabelText('HR plan'), { target: { value: 'paid' } }); fireEvent.change(screen.getByLabelText('Product seats'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /I agree to automatic monthly renewal/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' })); fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment' }));
  expect(await screen.findByRole('link', { name: 'Continue to Paystack' })).toHaveAttribute('href', 'https://checkout.paystack.com/example');
  expect(checkoutBody).toEqual({ plan_id: 'paid', seats: 5, provider_key: 'paystack', auto_renew: true });
  expect(screen.getByText(/Your records are retained/)).toBeInTheDocument();
});
it('rejects invalid selection with useful focus before requesting a quote', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); return summary(); });
  render(<App />); await screen.findByLabelText('HR plan');
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a plan'); expect(screen.getByLabelText('HR plan')).toHaveFocus();
});
it('discards an old organization billing response after switching organizations', async () => {
  let release: ((value: BillingSummary) => void) | undefined;
  transport(url => {
    if (url === '/organizations/a/billing') return new Promise<BillingSummary>(resolve => { release = resolve; });
    if (url === '/organizations/b/billing') { const result = summary(); result.subscriptions[0].plan = { ...free, name: 'Beta subscription' }; return result; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />); await screen.findByLabelText('Organization'); await waitFor(() => expect(release).toBeTypeOf('function'));
  fireEvent.change(screen.getByLabelText('Organization'), { target: { value: 'b' } }); await screen.findByText('Beta subscription');
  release?.(summary()); await new Promise(resolve => setTimeout(resolve, 10));
  expect(screen.getByText('Beta subscription')).toBeInTheDocument(); expect(screen.queryByText('HR Free', { selector: 'strong' })).not.toBeInTheDocument();
});

it('directs an effective cancellation to plan selection without offering renewal reversal', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, status: 'canceled', stored_status: 'canceled', can_access: false, cancel_at_period_end: true }; return result; });
  render(<App />);
  expect(await screen.findByText('Cancellation has taken effect. Choose a free plan or start a new paid term below.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Keep subscription' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Review plan and price' })).toBeEnabled();
});
