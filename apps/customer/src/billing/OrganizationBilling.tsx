import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationSwitcher from '../components/OrganizationSwitcher';
import { Button } from '@stechad/ui/button';
import { Check, ChevronDown, History, Layers, Receipt, RefreshCw, UsersRound } from 'lucide-react';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@stechad/ui/dialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { type BillingSummary, type Feature, type Invoice, type Line, type Plan, type Quote, type Payment, type Subscription, featureNames, money, trialLeft } from '@stechad/platform-client/contracts/billing';
import { notify } from '@stechad/ui/sonner';
import { redirect } from './redirect';
const selectClass = 'min-h-10 w-full rounded-md border bg-background px-3 py-2 text-sm';

// Billing shows calendar dates; the time of day is noise here (periods start and end at midnight UTC).
const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const sentence = (value: string) => { const text = value.replace(/[._]/g, ' '); return text.charAt(0).toUpperCase() + text.slice(1); };
const tones: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  warn: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  muted: 'bg-gray-100 text-gray-700 ring-gray-500/20',
  test: 'bg-violet-50 text-violet-700 ring-violet-600/20',
};
const toneFor = (status: string) => status === 'test' ? 'test' : ['active', 'succeeded', 'paid'].includes(status) ? 'good' : status === 'trialing' ? 'info' : ['past_due', 'grace', 'open', 'pending', 'processing'].includes(status) ? 'warn' : 'muted';
// Status is always written out, so colour is never the only signal.
function Badge({ status, children }: { status: string; children?: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[toneFor(status)]}`}>{children || sentence(status)}</span>;
}
// History actions whose generated wording would read as jargon.
const historyLabels: Record<string, string> = {
  'payment_method.mode_retired': 'Automatic renewal skipped: the saved card was a test card. Pay the renewal invoice to continue.',
  'payment.expired': 'Payment expired: no payment arrived within 24 hours',
  'checkout.discarded': 'Unfinished checkout discarded',
  'trial.kept': 'Plan kept after the trial; the remaining trial days carried over',
  'trial.ended': 'Trial ended; moved to HR Free',
  'trial.email_sent': 'Trial email sent to owners and the billing contact',
};
// Sandbox payments grant the plan in development; the label keeps them from passing as real revenue.
function TestBadge() {
  return <span title="Paid with test payment keys. No real money moved."><Badge status="test">Test payment</Badge></span>;
}
// Review and pay in one place: price lines, then (only when money is due now) the
// provider and renewal consent, then a Pay button that names both amount and provider.
type CheckoutPayment = { providers: BillingSummary['providers']; provider: string; autoRenew: boolean; busy: boolean; onProvider: (key: string) => void; onAutoRenew: (value: boolean) => void };
function CheckoutDialog({ title, description, lines, total, currency, totalLabel, note, warning, needsPayment, onClose, onPay, children, providers, provider, autoRenew, busy, onProvider, onAutoRenew }: CheckoutPayment & { title: string; description: string; lines: Line[]; total: number; currency: string; totalLabel: string; note?: string; warning?: string; needsPayment: boolean; onClose: () => void; onPay: () => void; children?: ReactNode }) {
  const chosen = providers.find(row => row.provider_key === provider);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
    <dl className="divide-y rounded-lg border text-sm">{lines.map((line, index) => <div key={index} className="flex justify-between gap-3 px-4 py-2"><dt>{line.description}</dt><dd className="tabular-nums">{money(line.amount_minor, currency)}</dd></div>)}<div className="flex justify-between gap-3 bg-muted/40 px-4 py-2 font-semibold"><dt>{totalLabel}</dt><dd className="tabular-nums">{money(total, currency)}</dd></div></dl>
    {needsPayment && (providers.length ? <fieldset className="space-y-3"><legend className="text-sm font-semibold">Payment</legend>
      {providers.length === 1 && chosen ? <p className="text-sm">Paying with <span className="font-medium">{chosen.name}</span>{chosen.mode === 'test' ? ' (test mode)' : ''}</p>
        : <div className="space-y-2"><Label htmlFor="billing-provider">Payment provider</Label><select id="billing-provider" value={provider} disabled={busy} className={selectClass} onChange={event => onProvider(event.target.value)}>{providers.map(row => <option key={row.provider_key} value={row.provider_key}>{row.name}{row.mode === 'test' ? ' (test mode)' : ''}</option>)}</select></div>}
      <label className={`flex items-start gap-3 text-sm ${chosen?.automatic_renewal_available ? 'cursor-pointer' : 'opacity-70'}`}><input className="mt-0.5 h-4 w-4 accent-[#8B0000]" type="checkbox" checked={autoRenew} disabled={busy || !chosen?.automatic_renewal_available} onChange={event => onAutoRenew(event.target.checked)} /><span>I agree to automatic monthly renewal, including my selected seats and any metered usage charges, if this payment method supports reusable authorization.</span></label>
      <p className="text-xs text-muted-foreground">{chosen && !chosen.automatic_renewal_available ? `Automatic renewal is not available with ${chosen.name}. Pay each renewal invoice from this page before the grace period ends.` : 'You can turn off automatic renewal at any time. Without it, each renewal needs another checkout payment.'} You finish paying on {chosen?.name || 'the provider'}'s secure page, then come back here.</p>
    </fieldset> : <Notice>Online payment is not configured. Free plan management remains available.</Notice>)}
    {note && <p className="text-xs text-muted-foreground">{note}</p>}
    {warning && <Notice tone="warn" role="note">{warning}</Notice>}
    {/* Pinned so Pay stays reachable when the dialog scrolls on small screens. */}
    <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap justify-end gap-2 border-t bg-background px-6 py-4"><Button variant="ghost" disabled={busy} onClick={onClose}>Back</Button>{children}{needsPayment && providers.length > 0 && <Button disabled={busy || !chosen} onClick={onPay}>Pay {money(total, currency)}{chosen ? ` with ${chosen.name}` : ''}</Button>}</div>
  </DialogContent></Dialog>;
}
function Section({ title, description, icon: Icon, action, children }: { title: string; description?: ReactNode; icon: typeof Receipt; action?: ReactNode; children: ReactNode }) {
  return <section className="rounded-xl border bg-background shadow-sm">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
      <div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary" aria-hidden="true"><Icon className="h-4 w-4" /></span>
        <div className="min-w-0"><h2 className="text-lg font-semibold leading-tight">{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div></div>
      {action}
    </header>
    <div className="space-y-5 px-5 py-5 sm:px-6">{children}</div>
  </section>;
}
function Notice({ tone = 'info', role, children }: { tone?: 'info' | 'warn' | 'danger'; role?: 'alert' | 'status' | 'note'; children: ReactNode }) {
  const style = tone === 'danger' ? 'border-destructive/30 bg-destructive/5 text-destructive' : tone === 'warn' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-primary/20 bg-primary/5 text-foreground';
  return <div role={role} className={`rounded-lg border px-4 py-3 text-sm ${style}`}>{children}</div>;
}
function Stat({ label, value, detail, urgent = false, children }: { label: string; value: string; detail?: string; urgent?: boolean; children?: ReactNode }) {
  return <div className={`rounded-lg border p-4 ${urgent ? 'border-amber-300 bg-amber-50' : 'bg-muted/30'}`}><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1.5 text-base font-semibold tabular-nums">{value}</p>{children}{detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>;
}
function Meter({ used, total }: { used: number; total: number }) {
  const share = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={`h-full rounded-full ${share >= 100 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${share}%` }} /></div>;
}
// Mirrors the server's paidPlan: anything chargeable, including metered usage, makes a plan paid.
const paidPlan = (plan: Plan) => plan.base_amount_minor > 0 || plan.seat_amount_minor > 0 || Object.values(plan.features).some(feature => feature.unit_amount_minor > 0);
// The seat box takes the total; spell out what the base fee covers and what the extra seats add.
const seatBreakdown = (plan: Plan, seats: number) => {
  const limit = plan.max_seats !== null ? ` Up to ${plan.max_seats} seats.` : '';
  if (plan.seat_amount_minor === 0 || !Number.isInteger(seats) || seats < 1) return `The base fee includes ${plan.included_seats} seats.${plan.seat_amount_minor > 0 ? ` Each extra seat costs ${money(plan.seat_amount_minor, plan.currency)} per month.` : ''}${limit}`;
  const extra = Math.max(0, seats - plan.included_seats);
  return `${plan.included_seats} included in the base fee (${money(plan.base_amount_minor, plan.currency)}) + ${extra} extra × ${money(plan.seat_amount_minor, plan.currency)} = ${money(plan.base_amount_minor + extra * plan.seat_amount_minor, plan.currency)} per month.${limit}`;
};
const monthly = (subscription: Subscription) => subscription.plan.base_amount_minor + Math.max(0, (subscription.seat_quantity ?? 0) - subscription.plan.included_seats) * subscription.plan.seat_amount_minor;
const featureName = (key: string) => featureNames[key] || sentence(key.replace(/^hr\./, ''));
// AI requests are capped, not billed; they show under Organization settings › AI features.
const billedUsage = (quantities: Record<string, number>) => Object.entries(quantities).filter(([feature]) => feature !== 'hr.ai');
const usageNames: Record<string, string> = { 'hr.projects': 'HR projects created', 'hr.recruitment': 'Job postings created', 'hr.payroll': 'People paid through Payroll' };
const usageName = (key: string) => usageNames[key] || featureName(key);
// What a feature includes and what more of it costs. Payroll is priced for each person paid, often from the first one.
const featureTerms = (key: string, { included_units: included, hard_limit, unit_amount_minor }: Feature, currency: string) => key === 'hr.payroll'
  ? unit_amount_minor > 0 ? ` · ${money(unit_amount_minor, currency)} for each person paid${included ? `, after the first ${included} each month` : ''}` : ''
  : `${included !== null ? ` · ${included} included per period` : ''}${unit_amount_minor > 0 ? ` · ${money(unit_amount_minor, currency)} per additional` : ''}${hard_limit !== null ? ` · limit ${hard_limit}` : ''}`;
// tooSmall: more people use HR than the plan's maximum seats, so it can't be chosen.
function PlanCard({ plan, checked, current, trialUsed, disabled, tooSmall, onChoose }: { plan: Plan; checked: boolean; current: boolean; trialUsed: boolean; disabled: boolean; tooSmall?: number; onChoose: () => void }) {
  return <label className={`relative flex cursor-pointer flex-col gap-3 rounded-lg border bg-background p-4 transition-colors focus-within:ring-2 focus-within:ring-primary/40 hover:border-primary/50 ${checked ? 'border-primary ring-1 ring-primary' : ''} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}>
    <input type="radio" name="billing-plan" value={plan.plan_id} className="sr-only" checked={checked} disabled={disabled} onChange={onChoose} />
    <span className="flex items-start justify-between gap-2"><span className="font-semibold">{plan.name}</span>
      {checked ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white" aria-hidden="true"><Check className="h-3 w-3" /></span> : current ? <Badge status="active">Current plan</Badge> : null}</span>
    <span><span className="text-2xl font-semibold tabular-nums">{money(plan.base_amount_minor, plan.currency)}</span><span className="text-sm text-muted-foreground"> / month</span></span>
    <span className="space-y-1 text-sm text-muted-foreground">
      <span className="block">{plan.included_seats} seats included</span>
      <span className="block">{plan.seat_amount_minor > 0 ? `${money(plan.seat_amount_minor, plan.currency)} per extra seat` : 'No extra seats'}{plan.max_seats !== null ? ` · up to ${plan.max_seats}` : ''}</span>
      {plan.trial_days > 0 && (trialUsed ? <span className="block text-text-muted">Free trial already used</span> : <span className="block text-primary">{plan.trial_days}-day free trial</span>)}
      {current && checked && <span className="block">Current plan</span>}
      {tooSmall !== undefined && <span className="block font-medium text-amber-800">Too small: {tooSmall} people use HR</span>}
    </span>
  </label>;
}
export default function OrganizationBilling({ embedded = false }: { embedded?: boolean }) {
  const { activeOrganizationId, organizations, user, logout, selectOrganization } = useAuthContext();
  const organizationName = organizations?.find(row => row.organization_id === activeOrganizationId)?.name;
  const base = `organizations/${encodeURIComponent(activeOrganizationId)}/billing`;
  const [data, setData] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  // Only a failed page load stays on the page; action outcomes are toasts.
  const [error, setError] = useState('');
  const [planId, setPlanId] = useState(''), [seats, setSeats] = useState('5');
  const [provider, setProvider] = useState(''), [autoRenew, setAutoRenew] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null), [paying, setPaying] = useState<Invoice | null>(null);
  const [reload, setReload] = useState(0);
  const sequence = useRef(0), callbackChecked = useRef('');
  const subscription = data?.subscriptions.find(row => row.product_key === 'hr');
  const selected = data?.plans.find(row => row.plan_id === planId);
  useEffect(() => {
    document.title = 'Organization billing | STECHAD';
    const request = ++sequence.current;
    setData(null); setLoading(true); setBusy(false); setError(''); setQuote(null); setPaying(null); setAutoRenew(false); setPlanId('');
    void api.get(base).then(async response => {
      if (request !== sequence.current) return;
      const next = response.data as BillingSummary; setData(next); setProvider(next.providers[0]?.provider_key || '');
      const query = new URLSearchParams(window.location.search), reference = query.get('payment_reference');
      // Flutterwave adds its transaction id to the return URL; the server only uses it as a lookup hint.
      const transactionId = query.get('transaction_id'), hint = transactionId && /^[0-9]{1,30}$/.test(transactionId) ? { transaction_id: transactionId } : {};
      if (reference && next.payments.some(payment => payment.reference === reference) && callbackChecked.current !== `${base}:${reference}`) {
        callbackChecked.current = `${base}:${reference}`;
        try {
          const checked = await api.post(`${base}/payments/${encodeURIComponent(reference)}/verify`, hint);
          if (request !== sequence.current) return;
          if (checked.data.status === 'succeeded') {
            const refreshed = await api.get(base); if (request !== sequence.current) return; setData(refreshed.data);
          }
          if (checked.data.status === 'succeeded') notify.success('Payment confirmed.'); else notify.info('Payment is awaiting confirmation. Check its status again in a moment.');
        } catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
      }
    }).catch(cause => { if (request === sequence.current) setError(getErrorMessage(cause)); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [base, reload, user?.user_id]);
  // openCheckout: the response may carry a hosted checkout URL to send the browser to.
  // Status checks never redirect, even though their response repeats that URL.
  const action = async (path: string, body: object, success: string, { openCheckout = false } = {}) => {
    if (busy) return;
    const request = sequence.current; setBusy(true);
    try {
      const response = await api.post(`${base}/${path}`, body);
      if (request !== sequence.current) return;
      if (response.data?.reference) {
        const payment = response.data as Payment;
        if (openCheckout && payment.checkout_url && payment.status !== 'succeeded') { setQuote(null); setPaying(null); notify.info('Opening secure checkout…'); redirect.to(payment.checkout_url); return; }
        if (payment.status === 'succeeded') notify.success('Payment confirmed.'); else notify.info('Payment is not confirmed yet. If you finished paying, check again in a minute.');
        const refreshed = await api.get(base); if (request !== sequence.current) return; setData(refreshed.data);
      }
      // Refresh in place: a full reload would clear the confirmation before anyone sees it.
      else { const refreshed = await api.get(base); if (request !== sequence.current) return; setData(refreshed.data); setPlanId(''); if (success) notify.success(success); }
      setQuote(null); setPaying(null);
    } catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const quoteFor = async (plan: string, count: number) => {
    const request = sequence.current; setBusy(true);
    try { const response = await api.post(`${base}/products/hr/quote`, { plan_id: plan, seats: count }); if (request === sequence.current) setQuote(response.data); }
    catch (cause) { if (request === sequence.current) notify.error(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const review = async () => {
    if (!planId || !Number.isInteger(Number(seats)) || Number(seats) < 1) { notify.error('Choose a plan and enter a positive whole number of seats.'); (!planId ? document.querySelector<HTMLInputElement>('input[name="billing-plan"]') : document.getElementById('billing-seats'))?.focus(); return; }
    await quoteFor(planId, Number(seats));
  };
  // Keep the trialed plan: same plan and seats; the dialog shows the trial days carrying over.
  const keepTrialPlan = (row: Subscription) => { setAutoRenew(false); void quoteFor(row.plan.plan_id, row.seat_quantity ?? row.plan.included_seats); };
  // Trial emails link to ?organization=…&keep=1, and sign-up from the pricing page ends at ?organization=…&plan=…&seats=…:
  // switch to that organization, then open Keep or that plan's checkout once.
  const keepRequested = useRef(new URLSearchParams(window.location.search).get('keep') === '1');
  const planRequested = useRef((() => { const query = new URLSearchParams(window.location.search); return query.get('plan') ? { plan_id: query.get('plan')!, seats: Number(query.get('seats')) } : null; })());
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('organization');
    if (wanted && wanted !== activeOrganizationId && organizations?.some(row => row.organization_id === wanted)) void selectOrganization(wanted);
  }, [activeOrganizationId, organizations, selectOrganization]);
  useEffect(() => {
    if ((!keepRequested.current && !planRequested.current) || !data) return;
    const wanted = new URLSearchParams(window.location.search).get('organization');
    if (wanted && wanted !== activeOrganizationId) return;
    const keep = keepRequested.current, requested = planRequested.current;
    keepRequested.current = false; planRequested.current = null;
    const url = new URL(window.location.href); for (const key of ['keep', 'organization', 'plan', 'seats']) url.searchParams.delete(key); window.history.replaceState({}, '', url.pathname + url.search);
    const row = data.subscriptions.find(entry => entry.product_key === 'hr');
    if (keep) {
      if (row?.status === 'trialing') keepTrialPlan(row);
      else notify.info('This trial has already ended or been kept. Choose a plan below.');
      return;
    }
    const plan = data.plans.find(entry => entry.plan_id === requested!.plan_id && entry.product_key === 'hr');
    if (!plan) { notify.info('That plan is no longer offered. Choose a plan below.'); return; }
    if (!row) { notify.info(`Turn on HR for this organization first, then choose ${plan.name}.`); return; }
    const used = row.seats_used || 0;
    if (plan.max_seats !== null && used > plan.max_seats) { notify.error(`${used} people use HR here, more than ${plan.name} allows. Choose a larger plan below.`); return; }
    const asked = Number.isInteger(requested!.seats) && requested!.seats > 0 ? requested!.seats : plan.included_seats;
    const count = Math.min(plan.max_seats ?? Infinity, Math.max(plan.included_seats, used, asked));
    setPlanId(plan.plan_id); setSeats(String(count)); setAutoRenew(false);
    void quoteFor(plan.plan_id, count);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, activeOrganizationId]);
  const hrPlans = data?.plans.filter(row => row.product_key === 'hr') || [];
  const [showHistory, setShowHistory] = useState(false);
  const history = data ? (showHistory ? data.history : data.history.slice(0, 5)) : [];
  const ended = subscription?.status === 'canceled';
  const trial = subscription?.status === 'trialing' && subscription.trial_end ? trialLeft(subscription.trial_end) : null;
  const providerName = (key: string) => data?.providers.find(row => row.provider_key === key)?.name || sentence(key);
  const unfinished = data?.payments.filter(payment => !payment.automatic && ['initializing', 'pending', 'unknown'].includes(payment.status)) || [];
  // A first-term checkout whose payment failed, expired or never started: it holds no seats
  // and can be continued or discarded. One with a payment in progress shows above instead.
  const stalled = data?.invoices.filter(invoice => invoice.purpose === 'initial' && invoice.status === 'open' && !unfinished.some(row => row.invoice_id === invoice.invoice_id)) || [];
  const lastPayment = (invoiceId: string) => data?.payments.find(row => row.invoice_id === invoiceId);
  const payment = { providers: data?.providers || [], provider, autoRenew, busy, onProvider: (key: string) => { setProvider(key); setAutoRenew(false); }, onAutoRenew: setAutoRenew };
  return <div className={embedded ? '' : 'min-h-screen bg-muted/40'}>
    {!embedded && <header className="border-b bg-background p-4"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><span className="font-montserrat font-bold text-primary">STECHAD</span><OrganizationSwitcher /><Button variant="outline" onClick={() => void logout()}>Sign out</Button></div></header>}
    <main id="workspace-main" tabIndex={-1} className={embedded ? 'console-main space-y-6' : 'mx-auto max-w-5xl space-y-6 p-4 md:p-8'}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="console-title">Billing</h1><p className="console-lead">Subscriptions, seats and payments{organizationName ? ` for ${organizationName}` : ''}.</p></div>
        <Button variant="outline" size="sm" disabled={loading || busy} onClick={() => setReload(value => value + 1)}><RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh billing</Button>
      </div>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
      {data && unfinished.map(row => { const invoice = data.invoices.find(entry => entry.invoice_id === row.invoice_id); return <Notice tone="warn" key={row.payment_id}><div className="flex flex-wrap items-center justify-between gap-3">
        <p><span className="font-medium">Payment not finished</span>{invoice ? `: ${money(invoice.amount_minor, invoice.currency)} for ${invoice.plan_snapshot.name}` : ''} with {providerName(row.provider_key)}.</p>
        <div className="flex flex-wrap gap-2">{invoice?.status === 'open' && <Button size="sm" disabled={busy} onClick={() => void action(`invoices/${invoice.invoice_id}/payments`, { provider_key: row.provider_key, auto_renew: false }, '', { openCheckout: true })}>Continue payment</Button>}<Button variant="outline" size="sm" disabled={busy} onClick={() => void action(`payments/${encodeURIComponent(row.reference)}/verify`, {}, '')}>Check payment status</Button></div>
      </div></Notice>; })}
      {data && stalled.map(invoice => { const last = lastPayment(invoice.invoice_id), via = last && data.providers.some(row => row.provider_key === last.provider_key) ? last.provider_key : provider; return <Notice tone="warn" key={invoice.invoice_id}><div className="flex flex-wrap items-center justify-between gap-3">
        <div><p><span className="font-medium">Checkout not finished</span>: {money(invoice.amount_minor, invoice.currency)} for {invoice.plan_snapshot.name}.</p><p className="mt-0.5 text-muted-foreground">{last?.status === 'expired' ? 'The last payment expired with no money received.' : last ? 'The last payment did not go through.' : 'No payment was started.'} You can try again or discard it.</p></div>
        <div className="flex flex-wrap gap-2">{via && <Button size="sm" disabled={busy} onClick={() => void action(`invoices/${invoice.invoice_id}/payments`, { provider_key: via, auto_renew: false }, '', { openCheckout: true })}>Continue payment</Button>}<Button variant="outline" size="sm" disabled={busy} onClick={() => void action(`invoices/${invoice.invoice_id}/discard`, {}, 'Checkout discarded.')}>Discard checkout</Button></div>
      </div></Notice>; })}
      {loading && !data && <div className="space-y-4" role="status" aria-label="Loading billing…"><div className="h-56 animate-pulse rounded-xl bg-muted" /><div className="h-72 animate-pulse rounded-xl bg-muted" /></div>}
      {!loading && !data && !error && <Notice>Billing is available to organization owners and administrators. Your global account and other organizations remain available.</Notice>}
      {data && <>
        <Section title="HR subscription" icon={UsersRound} action={subscription && <span className="flex flex-wrap gap-2">{subscription.payment_mode === 'test' && <TestBadge />}<Badge status={subscription.status} /></span>}>
          {subscription ? <>
            <div className="flex flex-wrap items-baseline justify-between gap-2"><strong className="text-xl font-semibold">{subscription.plan.name}</strong>
              <p className="text-sm text-muted-foreground"><span className="text-lg font-semibold text-foreground tabular-nums">{money(monthly(subscription), subscription.plan.currency)}</span> / month</p></div>
            {subscription.payment_mode === 'test' && <p className="text-sm text-violet-700">This term was paid with test payment keys, so no real money moved. Production accepts live payments only.</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Seats" value={subscription.seat_quantity === null ? `${subscription.seats_used} used · unlimited` : `${subscription.seats_used} of ${subscription.seat_quantity} used`} detail={subscription.seat_quantity === null ? 'Preserved legacy seats' : `${Math.max(0, subscription.seat_quantity - subscription.seats_used)} available to assign`}>
                {subscription.seat_quantity !== null && <Meter used={subscription.seats_used} total={subscription.seat_quantity} />}
              </Stat>
              {trial ? <Stat label="Trial" value={trial.label} detail={`Ends ${day(subscription.trial_end!)}`} urgent={trial.urgent} /> : <Stat label="Current period" value={`${day(subscription.period_start)} – ${day(subscription.period_end)}`} detail={ended ? 'Ended' : subscription.cancel_at_period_end ? `Ends ${day(subscription.period_end)}` : `${paidPlan(subscription.plan) ? 'Renews' : 'Next period starts'} ${day(subscription.period_end)}`} />}
              {paidPlan(subscription.plan)
                ? <Stat label="Renewal" value={subscription.auto_renew ? 'Automatic' : 'Manual'} detail={subscription.auto_renew ? 'Charged to your saved payment method' : 'Pay each renewal invoice on this page'} />
                : <Stat label="Renewal" value="No payment needed" detail="Free plans continue each period at no charge" />}
            </div>
            {!subscription.can_access && <Notice tone="danger">HR access is unavailable. Your records are retained; you can manage billing here.</Notice>}
            {trial && <Notice tone={trial.urgent ? 'warn' : 'info'}><div className="flex flex-wrap items-center justify-between gap-3"><p><span className="font-medium">Trial · {trial.label}</span>, ends {day(subscription.trial_end!)}. Keep {subscription.plan.name} to continue after the trial; your remaining trial days carry over. Otherwise you move to HR Free if everyone using HR fits its seats, or HR access stops. A trial never turns into a paid plan by itself.</p><Button size="sm" disabled={busy} onClick={() => keepTrialPlan(subscription)}>Keep {subscription.plan.name} after my trial</Button></div></Notice>}
            {subscription.status === 'trial_expired' && <Notice tone="warn">Your trial has ended and more people use HR than HR Free allows. Pay for a plan, or remove people from HR to move to HR Free.</Notice>}
            {subscription.grace_end && <Notice tone="warn">Payment grace period ends {day(subscription.grace_end)}.</Notice>}
            {ended ? <Notice tone="warn">Cancellation has taken effect. Choose a free plan or start a new paid term below.</Notice> : subscription.cancel_at_period_end && <Notice tone="warn">Cancellation is scheduled for the end of this period.</Notice>}
            {subscription.pending_plan && subscription.plan_move && <Notice><p className="font-medium">Your plan moves to the current {subscription.pending_plan.name} on {day(subscription.pending_effective_at ?? subscription.period_end)}{paidPlan(subscription.pending_plan) ? `: ${money(monthly({ ...subscription, plan: subscription.pending_plan, seat_quantity: subscription.pending_seat_quantity }), subscription.pending_plan.currency)} a month for ${subscription.pending_seat_quantity} seats` : ''}.</p><p className="mt-0.5 text-muted-foreground">STECHAD is retiring your current version of {subscription.plan.name}. You can choose another plan below or cancel before then.{paidPlan(subscription.pending_plan) && monthly({ ...subscription, plan: subscription.pending_plan, seat_quantity: subscription.pending_seat_quantity }) > monthly(subscription) ? ' The higher price is charged automatically only if you turn automatic renewal on.' : ''}</p></Notice>}
            {subscription.pending_plan && !subscription.plan_move && <Notice><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">Scheduled: {subscription.pending_plan.name}, {subscription.pending_seat_quantity} seats, from {day(subscription.period_end)}.</p><p className="mt-0.5 text-muted-foreground">{subscription.plan.plan_key === 'legacy' ? 'STECHAD support scheduled the end of Preserved legacy HR. Contact them to change it, or choose a paid plan before then.' : 'New and restored assignments must fit this pending capacity.'}</p></div>{subscription.plan.plan_key !== 'legacy' && <Button variant="outline" size="sm" disabled={busy} onClick={() => void action('products/hr/changes', { clear: true }, 'Scheduled change removed.')}>Remove scheduled change</Button>}</div></Notice>}
            {billedUsage(subscription.usage.quantities).length > 0 && <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Usage this period</h3><p className="text-xs text-muted-foreground">{subscription.usage.quantities['hr.payroll'] === undefined ? 'Only successfully created records count.' : 'Only successfully created records, and people the wallet has paid, count.'}</p></div>
              <ul className="mt-2 divide-y rounded-lg border">{billedUsage(subscription.usage.quantities).map(([feature, quantity]) => { const { included_units = null, unit_amount_minor: price = 0 } = subscription.plan.features[feature] || {}, included = feature === 'hr.payroll' && !price ? null : included_units; return <li className="px-4 py-3 text-sm" key={feature}>
                <div className="flex items-center justify-between gap-3"><span>{usageName(feature)}</span><span className="tabular-nums text-muted-foreground">{included === 0 && price > 0 ? `${quantity} · ${money(price, subscription.plan.currency)} each` : included !== null ? `${quantity} of ${included} included` : `${quantity} · unlimited`}</span></div>
                {Boolean(included) && <Meter used={quantity} total={included!} />}
              </li>; })}</ul>
            </div>}
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              {paidPlan(subscription.plan) && <Button variant="outline" size="sm" disabled={busy || (!subscription.has_payment_method && !subscription.auto_renew) || subscription.cancel_at_period_end} onClick={() => void action('products/hr/renewal-preference', { auto_renew: !subscription.auto_renew }, 'Renewal preference updated.')}>{subscription.auto_renew ? 'Turn off automatic renewal' : 'Turn on automatic renewal'}</Button>}
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void selectOrganization(activeOrganizationId)}>Refresh HR access</Button>
              {subscription.cancel_at_period_end
                ? <Button className="sm:ml-auto" variant="outline" size="sm" disabled={busy || ended} onClick={() => void action('products/hr/cancellation', { cancel: false }, 'Cancellation removed.')}>Keep subscription</Button>
                : <Button className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:ml-auto" variant="ghost" size="sm" disabled={busy || ended} onClick={() => void action('products/hr/cancellation', { cancel: true }, 'Cancellation scheduled.')}>Cancel at period end</Button>}
            </div>
          </> : <p className="text-sm">HR is not activated. <Link className="font-medium text-primary underline" to="/organization/products/hr">Set up HR</Link> to start on the free plan, or choose a plan below.</p>}
        </Section>

        <Section title={subscription && !ended ? 'Change plan' : 'Choose a plan'} icon={Layers} description="Prices are monthly in NGN. Paid plan changes take effect at renewal without proration. Your existing access remains until you confirm a change.">
          {hrPlans.length ? <div role="radiogroup" aria-label="HR plan" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hrPlans.map(plan => <PlanCard key={plan.plan_id} plan={plan} checked={planId === plan.plan_id} current={subscription?.plan.plan_id === plan.plan_id && !ended} trialUsed={Boolean(subscription?.trial_used || data?.account.trial_used)}
              tooSmall={plan.max_seats !== null && (subscription?.seats_used || 0) > plan.max_seats ? subscription?.seats_used : undefined}
              disabled={busy || (plan.max_seats !== null && (subscription?.seats_used || 0) > plan.max_seats && subscription?.plan.plan_id !== plan.plan_id)}
              onChoose={() => { setPlanId(plan.plan_id); setQuote(null); setSeats(String(Math.min(plan.max_seats ?? Infinity, Math.max(plan.included_seats, subscription?.seats_used || 1)))); }} />)}
          </div> : <p className="text-sm text-muted-foreground">No plans are available right now.</p>}
          {selected && <><div className="grid items-end gap-4 sm:grid-cols-[12rem_1fr]">
            <div className="space-y-2"><Label htmlFor="billing-seats">Total seats</Label><Input id="billing-seats" type="number" inputMode="numeric" min={Math.max(1, selected?.included_seats || 1)} max={selected?.max_seats || undefined} value={seats} disabled={busy} onChange={event => { setSeats(event.target.value); setQuote(null); }} /></div>
            <p className="pb-2 text-sm text-muted-foreground">{seatBreakdown(selected, Number(seats))}</p>
          </div>
          {Object.entries(selected.features).some(([, value]) => value.enabled) && <ul className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">{Object.entries(selected.features).filter(([, value]) => value.enabled).map(([key, value]) => <li className="flex gap-2" key={key}><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>{featureName(key)}{featureTerms(key, value, selected.currency)}</span></li>)}</ul>}</>}
          <div className="flex justify-end border-t pt-4"><Button disabled={busy || !data.plans.length} onClick={() => void review()}>Review plan and price</Button></div>
        </Section>

        <Section title="Invoices and payments" icon={Receipt}>
          {!data.invoices.length ? <p className="text-sm text-muted-foreground">No subscription invoices yet. Paid plans and renewals will appear here.</p>
            : <ul className="divide-y rounded-lg border">{data.invoices.map(invoice => <li key={invoice.invoice_id}><details className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[1fr_auto_auto_auto] [&::-webkit-details-marker]:hidden">
                <span className="min-w-0"><span className="flex min-w-0 items-center gap-2 font-medium"><span className="truncate">{invoice.plan_snapshot.name}</span>{invoice.mode === 'test' && <TestBadge />}</span><span className="block text-xs text-muted-foreground">{day(invoice.period_start)} – {day(invoice.period_end)}</span></span>
                <span className="text-right font-medium tabular-nums">{money(invoice.amount_minor, invoice.currency)}</span>
                <Badge status={invoice.status} />
                <ChevronDown className="hidden h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180 sm:block" aria-hidden="true" />
              </summary>
              <div className="space-y-3 border-t bg-muted/20 px-4 py-3 text-sm">
                <p className="break-all text-xs text-muted-foreground">Invoice {invoice.invoice_id}</p>
                <ul className="space-y-1">{invoice.lines.map((line, index) => <li className="flex justify-between gap-3" key={index}><span>{line.description} · {line.quantity} × {money(line.unit_amount_minor, invoice.currency)}</span><span className="tabular-nums">{money(line.amount_minor, invoice.currency)}</span></li>)}</ul>
                {data.payments.filter(payment => payment.invoice_id === invoice.invoice_id).map(payment => <div className="flex flex-wrap items-center gap-3" key={payment.payment_id}><p>{sentence(payment.provider_key)} · {sentence(payment.status)}{payment.status === 'expired' ? ' · no money received' : ''}{payment.automatic ? ' · automatic' : ''}{payment.mode === 'test' ? ' · test mode, no money moved' : ''}</p>{payment.status !== 'succeeded' && <Button variant="outline" size="sm" disabled={busy} onClick={() => void action(`payments/${payment.reference}/verify`, {}, 'Payment checked.')}>Check payment status</Button>}</div>)}
                {invoice.status === 'open' && <Button size="sm" disabled={busy} onClick={() => { setAutoRenew(false); setPaying(invoice); }}>Pay {money(invoice.amount_minor, invoice.currency)}</Button>}
              </div>
            </details></li>)}</ul>}
        </Section>

        <Section title="Subscription history" icon={History}>
          {data.history.length ? <>
            <ol className="relative space-y-3 border-l pl-5">{history.map(row => <li className="relative text-sm" key={row.history_id}><span className="absolute -left-[1.4rem] top-1.5 h-2 w-2 rounded-full bg-primary/60" aria-hidden="true" /><span className="font-medium">{historyLabels[row.action] || sentence(row.action)}</span><span className="ml-2 text-muted-foreground">{day(row.created_at)}</span></li>)}</ol>
            {data.history.length > 5 && <Button variant="ghost" size="sm" onClick={() => setShowHistory(value => !value)}>{showHistory ? 'Show fewer' : `Show all ${data.history.length}`}</Button>}
          </> : <p className="text-sm text-muted-foreground">No subscription changes yet.</p>}
        </Section>
      </>}
      {quote && <CheckoutDialog {...payment} title={quote.paid_until ? `Keep ${quote.plan.name} after your trial` : `Confirm ${quote.plan.name}`} lines={quote.lines} total={quote.amount_minor} currency={quote.currency} totalLabel="Total per month"
        description={`${quote.seats} product seats. ${quote.paid_until ? `Pay now and your remaining trial days carry over: this paid month runs until ${day(quote.paid_until)}.` : quote.effective_at ? `Change takes effect ${day(quote.effective_at)} without proration.` : quote.amount_minor === 0 ? 'No payment is needed.' : 'A paid term starts only after your payment is verified.'}`}
        note="Metered usage may add the rates shown on the plan to a renewal invoice. Assignments and HR permissions remain separate from this subscription."
        warning={subscription?.plan.plan_key === 'legacy' && quote.plan.plan_key !== 'legacy' ? "You're on Preserved legacy HR with unlimited seats. Choosing this plan replaces it, and you can't switch back yourself. Only STECHAD support can restore it." : undefined}
        needsPayment={!quote.effective_at && quote.amount_minor > 0} onClose={() => setQuote(null)}
        onPay={() => void action('products/hr/checkout', { plan_id: quote.plan.plan_id, seats: quote.seats, provider_key: provider, auto_renew: autoRenew }, '', { openCheckout: true })}>
        {!quote.trial_available && quote.plan.trial_days > 0 && (subscription?.trial_used || data?.account.trial_used) && <p className="order-first basis-full text-sm text-text-muted">{subscription?.trial_used ? 'This organization has already had its free trial.' : "You've already used your free trial in another organization, so this plan starts paid."}</p>}
        {quote.trial_available && <Button disabled={busy} variant="outline" onClick={() => void action('products/hr/trial', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Trial started.')}>Start {quote.plan.trial_days}-day trial</Button>}
        {(quote.effective_at || quote.amount_minor === 0) && <Button disabled={busy} onClick={() => void action('products/hr/changes', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Plan selection saved.')}>{quote.effective_at ? 'Schedule change at renewal' : 'Use free plan'}</Button>}
      </CheckoutDialog>}
      {paying && <CheckoutDialog {...payment} title={`Pay invoice for ${paying.plan_snapshot.name}`} lines={paying.lines} total={paying.amount_minor} currency={paying.currency} totalLabel="Total due"
        description={`${sentence(paying.purpose)} invoice for ${day(paying.period_start)} – ${day(paying.period_end)}.`} needsPayment onClose={() => setPaying(null)}
        onPay={() => void action(`invoices/${paying.invoice_id}/payments`, { provider_key: provider, auto_renew: autoRenew }, '', { openCheckout: true })} />}
    </main>
  </div>;
}
