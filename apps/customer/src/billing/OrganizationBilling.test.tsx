import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import api from '@stechad/platform-client/apiService';
import type { BillingSummary, Invoice, Plan } from '@stechad/platform-client/contracts/billing';
import { redirect } from './redirect';
const features = { 'hr.core': { enabled: true, included_units: null, hard_limit: null, unit_amount_minor: 0 }, 'hr.projects': { enabled: true, included_units: 5, hard_limit: 10, unit_amount_minor: 100 } };
const paid: Plan = { plan_id: 'paid', product_key: 'hr', plan_key: 'pro', version: 1, name: 'HR Professional', currency: 'NGN', base_amount_minor: 100000, seat_amount_minor: 10000, included_seats: 3, max_seats: 20, trial_days: 14, grace_days: 7, features, visibility: 'public', available: true };
const free = { ...paid, plan_id: 'free', plan_key: 'free', name: 'HR Free', base_amount_minor: 0, seat_amount_minor: 0, included_seats: 5, max_seats: 5 };
const summary = (): BillingSummary => ({ subscriptions: [{ subscription_id: 'sub-a', product_key: 'hr', plan: free, status: 'active', stored_status: 'active', can_access: true, seat_quantity: 5, seats_used: 1, period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', trial_end: null, trial_used: false, grace_end: null, auto_renew: false, has_payment_method: false, cancel_at_period_end: false, pending_plan: null, pending_seat_quantity: null, usage: { period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', quantities: { 'hr.projects': 1 } } }], plans: [free, paid], providers: [{ provider_key: 'paystack', name: 'Paystack', mode: 'test', automatic_renewal_available: true }], account: { email: 'owner@example.test' }, invoices: [], payments: [], history: [] });
let redirected: string[] = [];
beforeEach(() => { redirected = []; vi.spyOn(redirect, 'to').mockImplementation(url => { redirected.push(url); }); window.history.replaceState({}, '', '/organization/billing'); sessionStorage.clear(); api.setToken('billing-owner'); api.setOrganization('a'); });
function transport(handler: (url: string, body: Record<string, unknown>, method: string) => unknown | Promise<unknown>) {
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/auth/me') data = { user: { user_id: 'owner', email: 'owner@example.test', role: null }, organizations: [{ organization_id: 'a', name: 'Alpha' }, { organization_id: 'b', name: 'Beta' }], active_organization_id: config.headers['X-Organization-Id'] || 'a' };
    // The organization console sidebar loads the product list (and pending joins for managers) on every page.
    else if (/^\/organizations\/[ab]\/products$/.test(config.url || '')) data = { products: [{ product_key: 'hr', name: 'HR', status: 'available', activation: { status: 'active' } }], can_manage: true };
    else if (/^\/organizations\/[ab]\/join-requests$/.test(config.url || '')) data = { requests: [] };
    else data = await handler(config.url || '', config.data ? JSON.parse(config.data) : {}, config.method || 'get');
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
}
it('opens billing without HR authority or requests and shows immutable plan and usage information', async () => {
  // Free with nothing metered: the period rolls over without a charge.
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.subscriptions[0].plan = { ...free, features: { ...features, 'hr.projects': { ...features['hr.projects'], unit_amount_minor: 0 } } }; return result; });
  render(<App />);
  expect(await screen.findByText('1 of 5 used')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Billing' })).toBeInTheDocument();
  expect(screen.getByText('HR projects created')).toBeInTheDocument();
  expect(screen.getByText('1 of 5 included')).toBeInTheDocument();
  expect(screen.getByText(/^Next period starts /)).toBeInTheDocument();
  expect(screen.getByText('No payment needed')).toBeInTheDocument();
  expect(screen.queryByText('Pay each renewal invoice on this page')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /automatic renewal/ })).not.toBeInTheDocument();
  expect(screen.queryByText(/^Renews /)).not.toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /HR Free/ })).toHaveAccessibleName(expect.stringContaining('Current plan'));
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
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  fireEvent.click(screen.getByRole('radio', { name: /HR Professional/ })); fireEvent.change(screen.getByLabelText('Total seats'), { target: { value: '5' } });
  expect(writes).toEqual([]);
  expect(screen.getByText(/^3 included in the base fee \(.*1,000.*\) \+ 2 extra × .*100.* = .*1,200.* per month\. Up to 20 seats\.$/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  const confirm = await screen.findByRole('button', { name: 'Start 14-day trial' });
  expect(writes).toEqual(['/organizations/a/billing/products/hr/quote']);
  expect(screen.getByRole('heading', { name: 'Confirm HR Professional' })).toBeInTheDocument();
  fireEvent.click(confirm); await waitFor(() => expect(writes[writes.length - 1]).toBe('/organizations/a/billing/products/hr/trial'));
});
it('names the features of the chosen plan in plain words', async () => {
  const on = features['hr.core'];
  transport(() => { const result = summary(); result.plans = result.plans.map(plan => ({ ...plan, features: { ...plan.features, 'hr.talent_page': on, 'hr.ai': on, 'hr.payroll': plan.plan_key === 'free' ? { ...on, enabled: false } : on } })); return result; });
  render(<App />);
  fireEvent.click(await screen.findByRole('radio', { name: new RegExp(paid.name) }));
  for (const name of ['Core HR', 'Talent page', 'AI features', 'Payroll']) expect(await screen.findByText(name)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /HR Free/ }));
  await waitFor(() => expect(screen.queryByText('Payroll')).not.toBeInTheDocument());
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
  fireEvent.click(screen.getByRole('radio', { name: /HR Professional/ })); fireEvent.change(screen.getByLabelText('Total seats'), { target: { value: '5' } });
  expect(screen.queryByRole('checkbox', { name: /I agree to automatic monthly renewal/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  expect(await screen.findByText('Paystack')).toBeInTheDocument(); expect(screen.queryByLabelText('Payment provider')).not.toBeInTheDocument();
  expect(screen.getByText('This organization has already had its free trial.')).toBeInTheDocument(); expect(screen.getAllByText('Free trial already used').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('checkbox', { name: /I agree to automatic monthly renewal/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Pay .*1,200\.00 with Paystack$/ }));
  await waitFor(() => expect(redirected).toEqual(['https://checkout.paystack.com/example']));
  expect(checkoutBody).toEqual({ plan_id: 'paid', seats: 5, provider_key: 'paystack', auto_renew: true });
  expect(screen.getByText(/Your records are retained/)).toBeInTheDocument();
});
it('rejects invalid selection with useful focus before requesting a quote', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); return summary(); });
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  expect(await screen.findByText(/^Choose a plan/)).toBeInTheDocument(); expect(screen.getByRole('radio', { name: /HR Free/ })).toHaveFocus();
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
it('offers each enabled provider and explains manual renewal for FairsurePay', async () => {
  let checkoutBody: Record<string, unknown> | undefined;
  transport((url, body) => {
    if (url === '/organizations/a/billing') return { ...summary(), providers: [{ provider_key: 'paystack', name: 'Paystack', mode: 'test', automatic_renewal_available: true }, { provider_key: 'fairsure', name: 'FairsurePay', mode: 'test', automatic_renewal_available: false }] };
    if (url.endsWith('/quote')) return { plan: paid, seats: 5, currency: 'NGN', amount_minor: 120000, lines: [], effective_at: null, trial_available: false };
    if (url.endsWith('/checkout')) { checkoutBody = body; return { reference: 'stechad_fs', status: 'pending', checkout_url: 'https://sandbox.fairsurepay.com/?ref=stechad_fs', provider_key: 'fairsure' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  fireEvent.click(screen.getByRole('radio', { name: /HR Professional/ })); fireEvent.change(screen.getByLabelText('Total seats'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  fireEvent.change(await screen.findByLabelText('Payment provider'), { target: { value: 'fairsure' } });
  expect(screen.getByRole('checkbox', { name: /I agree to automatic monthly renewal/ })).toBeDisabled();
  expect(screen.getByText(/Automatic renewal is not available with FairsurePay/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Pay .* with FairsurePay$/ }));
  await waitFor(() => expect(redirected).toEqual(['https://sandbox.fairsurepay.com/?ref=stechad_fs']));
  expect(checkoutBody).toEqual({ plan_id: 'paid', seats: 5, provider_key: 'fairsure', auto_renew: false });
});
it('passes the Flutterwave transaction id back to the server when returning from checkout', async () => {
  window.history.replaceState({}, '', '/organization/billing?payment_reference=stechad_flw&status=successful&tx_ref=stechad_flw&transaction_id=288200108');
  let verifyBody: Record<string, unknown> | undefined;
  transport((url, body) => {
    if (url === '/organizations/a/billing') return { ...summary(), payments: [{ payment_id: 'p1', invoice_id: 'i1', reference: 'stechad_flw', status: 'pending', provider_key: 'flutterwave', automatic: false }] };
    if (url.endsWith('/payments/stechad_flw/verify')) { verifyBody = body; return { reference: 'stechad_flw', status: 'pending' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  expect(await screen.findByText(/awaiting confirmation/)).toBeInTheDocument();
  expect(verifyBody).toEqual({ transaction_id: '288200108' });
});
it('labels a term, invoice and payment settled with test keys', async () => {
  transport(url => {
    expect(url).toBe('/organizations/a/billing');
    const result = summary();
    result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, payment_mode: 'test' };
    result.invoices = [{ invoice_id: 'i1', product_key: 'hr', purpose: 'initial', status: 'paid', amount_minor: 120000, currency: 'NGN', period_start: '2026-12-01T00:00:00Z', period_end: '2027-01-01T00:00:00Z', lines: [], plan_snapshot: paid, paid_at: '2026-12-01T00:00:00Z', mode: 'test' }];
    result.payments = [{ payment_id: 'p1', invoice_id: 'i1', reference: 'stechad_test', status: 'succeeded', provider_key: 'paystack', mode: 'test', automatic: false }];
    return result;
  });
  render(<App />);
  expect(await screen.findByText(/paid with test payment keys, so no real money moved/)).toBeInTheDocument();
  expect(screen.getAllByText('Test payment')).toHaveLength(2);
  expect(screen.getByText('Paystack · Succeeded · test mode, no money moved')).toBeInTheDocument();
});
it('explains a renewal skipped because the saved card was a test card', async () => {
  transport(() => ({ ...summary(), history: [{ history_id: 'h1', product_key: 'hr', action: 'payment_method.mode_retired', created_at: '2026-12-12T00:00:00Z' }] }));
  render(<App />);
  expect(await screen.findByText(/Automatic renewal skipped: the saved card was a test card/)).toBeInTheDocument();
  expect(screen.queryByText('Payment method mode retired')).not.toBeInTheDocument();
});
it('shows no test label for a live-paid term', async () => {
  transport(() => { const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, payment_mode: 'live' }; return result; });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'HR subscription' })).toBeInTheDocument();
  expect(screen.queryByText('Test payment')).not.toBeInTheDocument();
  expect(screen.getByText(/^Renews /)).toBeInTheDocument();
});
const openInvoice = (): Invoice => ({ invoice_id: 'i1', product_key: 'hr', purpose: 'renewal', status: 'open', amount_minor: 120000, currency: 'NGN', period_start: '2027-01-01T00:00:00Z', period_end: '2027-02-01T00:00:00Z', lines: [{ kind: 'plan', description: 'HR Professional', quantity: 1, unit_amount_minor: 120000, amount_minor: 120000 }], plan_snapshot: paid, paid_at: null });
it('shows no seats or payment step before a plan is chosen, and no payment step for a scheduled change', async () => {
  transport((url) => {
    if (url === '/organizations/a/billing') { const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: paid }; return result; }
    if (url.endsWith('/quote')) return { plan: free, seats: 5, currency: 'NGN', amount_minor: 0, lines: [], effective_at: '2027-01-01T00:00:00Z', trial_available: false };
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  expect(screen.queryByLabelText('Total seats')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Payment method' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /HR Free/ }));
  expect(screen.getByLabelText('Total seats')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  expect(await screen.findByRole('button', { name: 'Schedule change at renewal' })).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Payment' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Pay / })).not.toBeInTheDocument();
});
it('pays an open invoice through the same checkout dialog', async () => {
  let body: Record<string, unknown> | undefined;
  transport((url, sent) => {
    if (url === '/organizations/a/billing') return { ...summary(), invoices: [openInvoice()] };
    if (url.endsWith('/invoices/i1/payments')) { body = sent; return { reference: 'stechad_inv', status: 'pending', checkout_url: 'https://checkout.paystack.com/inv', provider_key: 'paystack' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  fireEvent.click(await screen.findByText('HR Professional', { selector: '.truncate' }));
  fireEvent.click(screen.getByRole('button', { name: /^Pay .*1,200\.00$/ }));
  expect(await screen.findByRole('heading', { name: 'Pay invoice for HR Professional' })).toBeInTheDocument();
  expect(screen.getByText('Total due')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Pay .*1,200\.00 with Paystack$/ }));
  await waitFor(() => expect(redirected).toEqual(['https://checkout.paystack.com/inv']));
  expect(body).toEqual({ provider_key: 'paystack', auto_renew: false });
});
it('resumes an unfinished checkout from the top of the page, and status checks never redirect', async () => {
  const calls: string[] = [];
  transport((url, sent) => {
    if (url === '/organizations/a/billing') return { ...summary(), invoices: [openInvoice()], payments: [{ payment_id: 'p1', invoice_id: 'i1', reference: 'stechad_open', status: 'pending', provider_key: 'paystack', automatic: false }] };
    calls.push(url);
    if (url.endsWith('/verify')) return { reference: 'stechad_open', status: 'pending', checkout_url: 'https://checkout.paystack.com/open' };
    if (url.endsWith('/invoices/i1/payments')) { expect(sent).toEqual({ provider_key: 'paystack', auto_renew: false }); return { reference: 'stechad_open', status: 'pending', checkout_url: 'https://checkout.paystack.com/open' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  expect(await screen.findByText('Payment not finished')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Check payment status' })[0]); // the banner's; the collapsed invoice row has the same action
  expect(await screen.findByText(/Payment is not confirmed yet/)).toBeInTheDocument();
  expect(redirected).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Continue payment' }));
  await waitFor(() => expect(redirected).toEqual(['https://checkout.paystack.com/open']));
  expect(calls).toEqual(['/organizations/a/billing/payments/stechad_open/verify', '/organizations/a/billing/invoices/i1/payments']);
});
it('offers to continue or discard a checkout whose payment expired, which holds no seats', async () => {
  const calls: string[] = [];
  let discarded = false;
  transport(url => {
    if (url === '/organizations/a/billing') return discarded
      ? { ...summary(), invoices: [{ ...openInvoice(), purpose: 'initial', status: 'void' }], history: [{ history_id: 'h1', product_key: 'hr', action: 'checkout.discarded', created_at: '2026-12-12T00:00:00Z' }] }
      : { ...summary(), invoices: [{ ...openInvoice(), purpose: 'initial' }], payments: [{ payment_id: 'p1', invoice_id: 'i1', reference: 'stechad_old', status: 'expired', provider_key: 'paystack', automatic: false }] };
    calls.push(url);
    if (url.endsWith('/invoices/i1/discard')) { discarded = true; return { invoice_id: 'i1', status: 'void' }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  expect(await screen.findByText('Checkout not finished')).toBeInTheDocument();
  expect(screen.getByText(/The last payment expired with no money received/)).toBeInTheDocument();
  expect(screen.queryByText('Payment not finished')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue payment' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Discard checkout' }));
  expect(await screen.findByText('Checkout discarded.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Checkout not finished')).not.toBeInTheDocument());
  expect(screen.getByText('Unfinished checkout discarded')).toBeInTheDocument();
  expect(calls).toEqual(['/organizations/a/billing/invoices/i1/discard']);
});
it('warns a legacy organization that a new plan replaces Preserved legacy HR, and marks plans too small for its people', async () => {
  const legacy = { ...free, plan_id: 'legacy-plan', plan_key: 'legacy', name: 'Preserved legacy HR', included_seats: 0, max_seats: null };
  transport((url, sent) => {
    if (url === '/organizations/a/billing') { const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: legacy, seat_quantity: null, seats_used: 8 }; return result; }
    if (url.endsWith('/products/hr/quote')) { expect(sent).toEqual({ plan_id: paid.plan_id, seats: 8 }); return { plan: paid, seats: 8, lines: [{ kind: 'plan', description: paid.name, quantity: 1, unit_amount_minor: 120000, amount_minor: 120000 }], amount_minor: 120000, currency: 'NGN', effective_at: null, trial_available: false }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  expect(screen.getByRole('radio', { name: /HR Free/ })).toBeDisabled();
  expect(screen.getByText('Too small: 8 people use HR')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: new RegExp(paid.name) }));
  expect(screen.getByLabelText('Total seats')).toHaveValue(8);
  fireEvent.click(screen.getByRole('button', { name: 'Review plan and price' }));
  expect(await screen.findByRole('note')).toHaveTextContent("You're on Preserved legacy HR with unlimited seats. Choosing this plan replaces it, and you can't switch back yourself. Only STECHAD support can restore it.");
});
it('announces a plan move with its date and new price, without offering to remove it', async () => {
  const old = { ...paid, plan_id: 'paid-1', available: false }, next = { ...paid, plan_id: 'paid-2', version: 2, base_amount_minor: 150000 };
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: old, seat_quantity: 4, pending_plan: next, pending_seat_quantity: 4, pending_effective_at: '2027-02-01T00:00:00Z', plan_move: true }; return result; });
  render(<App />);
  expect(await screen.findByText('Your plan moves to the current HR Professional on Feb 1, 2027: ₦1,600.00 a month for 4 seats.')).toBeInTheDocument();
  expect(screen.getByText(/You can choose another plan below or cancel before then\. The higher price is charged automatically only if you turn automatic renewal on\./)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Remove scheduled change' })).not.toBeInTheDocument();
});

it('explains a support-scheduled end of Preserved legacy HR without offering to remove it', async () => {
  const legacy = { ...free, plan_id: 'legacy-plan', plan_key: 'legacy', name: 'Preserved legacy HR', included_seats: 0, max_seats: null };
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: legacy, seat_quantity: null, pending_plan: free, pending_seat_quantity: 5 }; return result; });
  render(<App />);
  expect(await screen.findByText(/STECHAD support scheduled the end of Preserved legacy HR/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Remove scheduled change' })).not.toBeInTheDocument();
});
it('counts down a trial, turns amber near the end, and hides trial offers from someone who already used theirs', async () => {
  transport(url => {
    expect(url).toBe('/organizations/a/billing');
    const result = summary();
    result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, status: 'trialing', trial_used: true, trial_end: new Date(Date.now() + 1.5 * 86400000).toISOString() };
    result.account = { ...result.account, trial_used: true };
    return result;
  });
  render(<App />);
  expect(await screen.findByText('Trial · 2 days left')).toBeInTheDocument();
  expect(screen.getByText('2 days left')).toBeInTheDocument();
  expect(screen.getByText(/Keep HR Professional to continue after the trial; your remaining trial days carry over/)).toBeInTheDocument();
  expect(screen.queryByText(/-day free trial/)).not.toBeInTheDocument();
});
it('hides the trial offer from a person who used a trial in another organization', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.account = { ...result.account, trial_used: true }; return result; });
  render(<App />); await screen.findByRole('radiogroup', { name: 'HR plan' });
  expect(screen.queryByText('14-day free trial')).not.toBeInTheDocument();
});
it('explains an ended trial that does not fit HR Free', async () => {
  transport(url => { expect(url).toBe('/organizations/a/billing'); const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, status: 'trial_expired', can_access: false, trial_used: true }; return result; });
  render(<App />);
  expect(await screen.findByText(/Your trial has ended and more people use HR than HR Free allows/)).toBeInTheDocument();
});
const trialing = () => { const result = summary(); result.subscriptions[0] = { ...result.subscriptions[0], plan: paid, status: 'trialing', trial_used: true, seat_quantity: 5, trial_end: new Date(Date.now() + 9.5 * 86400000).toISOString() }; return result; };
const keepQuote = { plan: paid, seats: 5, lines: [{ kind: 'plan', description: paid.name, quantity: 1, unit_amount_minor: 100000, amount_minor: 100000 }], amount_minor: 100000, currency: 'NGN', effective_at: null, trial_available: false, paid_until: '2027-01-21T09:00:00Z' };
it('keeps the trialed plan from the trial notice, showing the trial days carry over, then pays', async () => {
  const sent: unknown[] = [];
  transport((url, body) => {
    if (url === '/organizations/a/billing') return trialing();
    sent.push({ url, body });
    if (url.endsWith('/products/hr/quote')) return keepQuote;
    if (url.endsWith('/products/hr/checkout')) return { reference: 'stechad_keep', status: 'pending', checkout_url: 'https://checkout.paystack.com/keep' };
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Keep HR Professional after my trial' }));
  expect(await screen.findByRole('heading', { name: 'Keep HR Professional after your trial' })).toBeInTheDocument();
  expect(screen.getByText(/Pay now and your remaining trial days carry over: this paid month runs until Jan 21, 2027/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Pay / }));
  await waitFor(() => expect(redirected).toEqual(['https://checkout.paystack.com/keep']));
  expect(sent).toEqual([{ url: '/organizations/a/billing/products/hr/quote', body: { plan_id: paid.plan_id, seats: 5 } }, { url: '/organizations/a/billing/products/hr/checkout', body: { plan_id: paid.plan_id, seats: 5, provider_key: 'paystack', auto_renew: false } }]);
});
it('opens Keep once from a trial email link and tidies the address', async () => {
  window.history.replaceState({}, '', '/organization/billing?organization=a&keep=1');
  transport(url => url === '/organizations/a/billing' ? trialing() : url.endsWith('/products/hr/quote') ? keepQuote : (() => { throw new Error(`Unexpected request ${url}`); })());
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Keep HR Professional after your trial' })).toBeInTheDocument();
  expect(window.location.search).toBe('');
});

it('opens the checkout for a plan chosen on the pricing page, at the chosen team size', async () => {
  window.history.replaceState({}, '', '/organization/billing?organization=a&plan=paid&seats=8');
  const quotes: unknown[] = [];
  transport((url, body) => {
    if (url === '/organizations/a/billing') return summary();
    if (url.endsWith('/products/hr/quote')) { quotes.push(body); return { plan: paid, seats: 8, currency: 'NGN', amount_minor: 150000, lines: [], effective_at: null, trial_available: true }; }
    throw new Error(`Unexpected request ${url}`);
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Confirm HR Professional' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start 14-day trial' })).toBeInTheDocument();
  expect(quotes).toEqual([{ plan_id: 'paid', seats: 8 }]);
  expect(window.location.search).toBe('');
});
it('explains when a plan from the pricing page is no longer offered', async () => {
  window.history.replaceState({}, '', '/organization/billing?organization=a&plan=retired&seats=4');
  transport(url => url === '/organizations/a/billing' ? summary() : (() => { throw new Error(`Unexpected request ${url}`); })());
  render(<App />);
  expect(await screen.findByText('That plan is no longer offered. Choose a plan below.')).toBeInTheDocument();
});

it('names people paid through payroll in the usage, the plan and an invoice', async () => {
  const result = summary(), payroll = { enabled: true, included_units: 20, hard_limit: null, unit_amount_minor: 20000 };
  result.subscriptions[0].plan = { ...paid, features: { ...features, 'hr.payroll': payroll } }; result.subscriptions[0].usage.quantities = { 'hr.projects': 2, 'hr.recruitment': 1, 'hr.payroll': 25 };
  result.plans = [{ ...paid, features: { ...features, 'hr.payroll': payroll } }, { ...paid, plan_id: 'each', name: 'HR Each', features: { ...features, 'hr.payroll': { ...payroll, included_units: 0 } } }];
  result.invoices = [{ ...openInvoice(), lines: [{ kind: 'usage', description: 'People paid through Payroll, after the first 20', quantity: 5, unit_amount_minor: 20000, amount_minor: 100000 }] }];
  transport(() => result); render(<App />);
  const row = async () => (await screen.findByText('People paid through Payroll')).closest('li')!;
  expect(await row()).toHaveTextContent('25 of 20 included'); expect(screen.getByText('Job postings created').closest('li')).toHaveTextContent('1'); expect(screen.getByText(/people the wallet has paid/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /HR Professional/ })); expect(screen.getByText('Payroll · ₦200.00 for each person paid, after the first 20 each month')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /HR Each/ })); expect(screen.getByText('Payroll · ₦200.00 for each person paid')).toBeInTheDocument();
  expect(screen.getByText(/People paid through Payroll, after the first 20 · 5 × ₦200\.00/)).toBeInTheDocument();
});
it.each([[0, 20000, '7 · ₦200.00 each'], [null, 0, '7 · unlimited'], [20, 0, '7 · unlimited']])('counts people paid with %s included at %i kobo', async (included_units, unit_amount_minor, text) => {
  const result = summary(); result.subscriptions[0].plan = { ...paid, features: { ...features, 'hr.payroll': { enabled: true, included_units, hard_limit: null, unit_amount_minor } } }; result.subscriptions[0].usage.quantities = { 'hr.payroll': 7 };
  transport(() => result); render(<App />); expect((await screen.findByText('People paid through Payroll')).closest('li')).toHaveTextContent(text);
});
it('says nothing about payroll while the platform has it switched off', async () => {
  transport(() => summary()); render(<App />); await screen.findByText('HR projects created'); expect(screen.queryByText(/payroll|people the wallet/i)).not.toBeInTheDocument(); // the server leaves it out
});
