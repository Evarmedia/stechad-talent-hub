import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationSwitcher from '../components/OrganizationSwitcher';
import { Button } from '@stechad/ui/button';
import { Check, ChevronDown, CreditCard, History, Layers, Receipt, RefreshCw, UsersRound } from 'lucide-react';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@stechad/ui/dialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { type BillingSummary, type Plan, type Quote, type Payment, type Subscription, money } from '@stechad/platform-client/contracts/billing';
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
};
// Sandbox payments grant the plan in development; the label keeps them from passing as real revenue.
function TestBadge() {
  return <span title="Paid with test payment keys. No real money moved."><Badge status="test">Test payment</Badge></span>;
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
function Notice({ tone = 'info', role, children }: { tone?: 'info' | 'warn' | 'danger'; role?: 'alert' | 'status'; children: ReactNode }) {
  const style = tone === 'danger' ? 'border-destructive/30 bg-destructive/5 text-destructive' : tone === 'warn' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-primary/20 bg-primary/5 text-foreground';
  return <div role={role} className={`rounded-lg border px-4 py-3 text-sm ${style}`}>{children}</div>;
}
function Stat({ label, value, detail, children }: { label: string; value: string; detail?: string; children?: ReactNode }) {
  return <div className="rounded-lg border bg-muted/30 p-4"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1.5 text-base font-semibold tabular-nums">{value}</p>{children}{detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}</div>;
}
function Meter({ used, total }: { used: number; total: number }) {
  const share = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={`h-full rounded-full ${share >= 100 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${share}%` }} /></div>;
}
const monthly = (subscription: Subscription) => subscription.plan.base_amount_minor + Math.max(0, (subscription.seat_quantity ?? 0) - subscription.plan.included_seats) * subscription.plan.seat_amount_minor;
const featureName = (key: string) => key === 'hr.core' ? 'Core HR' : key === 'hr.projects' ? 'HR projects' : key === 'hr.jobs' || key === 'hr.job_postings' ? 'Job postings' : sentence(key.replace(/^hr\./, ''));
const usageName = (key: string) => key === 'hr.projects' ? 'HR projects created' : 'Job postings created';
function PlanCard({ plan, checked, current, trialUsed, disabled, onChoose }: { plan: Plan; checked: boolean; current: boolean; trialUsed: boolean; disabled: boolean; onChoose: () => void }) {
  return <label className={`relative flex cursor-pointer flex-col gap-3 rounded-lg border bg-background p-4 transition-colors focus-within:ring-2 focus-within:ring-primary/40 hover:border-primary/50 ${checked ? 'border-primary ring-1 ring-primary' : ''} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}>
    <input type="radio" name="billing-plan" value={plan.plan_id} className="sr-only" checked={checked} disabled={disabled} onChange={onChoose} />
    <span className="flex items-start justify-between gap-2"><span className="font-semibold">{plan.name}</span>
      {checked ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white" aria-hidden="true"><Check className="h-3 w-3" /></span> : current ? <Badge status="active">Current plan</Badge> : null}</span>
    <span><span className="text-2xl font-semibold tabular-nums">{money(plan.base_amount_minor, plan.currency)}</span><span className="text-sm text-muted-foreground"> / month</span></span>
    <span className="space-y-1 text-sm text-muted-foreground">
      <span className="block">{plan.included_seats} seats included</span>
      <span className="block">{plan.seat_amount_minor > 0 ? `${money(plan.seat_amount_minor, plan.currency)} per extra seat` : 'No extra seats'}{plan.max_seats !== null ? ` · up to ${plan.max_seats}` : ''}</span>
      {plan.trial_days > 0 && !trialUsed && <span className="block text-primary">{plan.trial_days}-day free trial</span>}
      {current && checked && <span className="block">Current plan</span>}
    </span>
  </label>;
}
export default function OrganizationBilling({ embedded = false }: { embedded?: boolean }) {
  const { activeOrganizationId, organizations, user, logout, selectOrganization } = useAuthContext();
  const organizationName = organizations?.find(row => row.organization_id === activeOrganizationId)?.name;
  const base = `organizations/${encodeURIComponent(activeOrganizationId)}/billing`;
  const [data, setData] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [planId, setPlanId] = useState(''), [seats, setSeats] = useState('5');
  const [provider, setProvider] = useState(''), [autoRenew, setAutoRenew] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null), [checkout, setCheckout] = useState<Payment | null>(null);
  const [reload, setReload] = useState(0);
  const sequence = useRef(0), callbackChecked = useRef('');
  const subscription = data?.subscriptions.find(row => row.product_key === 'hr');
  const selected = data?.plans.find(row => row.plan_id === planId);
  const configuredProvider = data?.providers.find(row => row.provider_key === provider);
  useEffect(() => {
    document.title = 'Organization billing | STECHAD';
    const request = ++sequence.current;
    setData(null); setLoading(true); setBusy(false); setError(''); setMessage(''); setQuote(null); setCheckout(null); setAutoRenew(false); setPlanId('');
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
          setMessage(checked.data.status === 'succeeded' ? 'Payment confirmed.' : 'Payment is awaiting confirmation. You can check it again below.');
        } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
      }
    }).catch(cause => { if (request === sequence.current) setError(getErrorMessage(cause)); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [base, reload, user?.user_id]);
  const action = async (path: string, body: object, success: string) => {
    if (busy) return;
    const request = sequence.current; setBusy(true); setError(''); setMessage('');
    try {
      const response = await api.post(`${base}/${path}`, body);
      if (request !== sequence.current) return;
      if (response.data?.reference) { setCheckout(response.data); setMessage(response.data.status === 'succeeded' ? 'Payment confirmed.' : 'Checkout is pending. Complete payment, then check its status below.'); if (response.data.status === 'succeeded') { const refreshed = await api.get(base); if (request !== sequence.current) return; setData(refreshed.data); } }
      else { setMessage(success); setReload(value => value + 1); }
      setQuote(null);
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const review = async () => {
    if (!planId || !Number.isInteger(Number(seats)) || Number(seats) < 1) { setError('Choose a plan and enter a positive whole number of seats.'); (!planId ? document.querySelector<HTMLInputElement>('input[name="billing-plan"]') : document.getElementById('billing-seats'))?.focus(); return; }
    const request = sequence.current; setBusy(true); setError('');
    try { const response = await api.post(`${base}/products/hr/quote`, { plan_id: planId, seats: Number(seats) }); if (request === sequence.current) setQuote(response.data); }
    catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  const hrPlans = data?.plans.filter(row => row.product_key === 'hr') || [];
  const [showHistory, setShowHistory] = useState(false);
  const history = data ? (showHistory ? data.history : data.history.slice(0, 5)) : [];
  const ended = subscription?.status === 'canceled';
  return <div className={embedded ? '' : 'min-h-screen bg-muted/40'}>
    {!embedded && <header className="border-b bg-background p-4"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><span className="font-montserrat font-bold text-primary">STECHAD</span><OrganizationSwitcher /><Button variant="outline" onClick={() => void logout()}>Sign out</Button></div></header>}
    <main id="workspace-main" tabIndex={-1} className={embedded ? 'console-main space-y-6' : 'mx-auto max-w-5xl space-y-6 p-4 md:p-8'}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="console-title">Billing</h1><p className="console-lead">Subscriptions, seats and payments{organizationName ? ` for ${organizationName}` : ''}.</p></div>
        <Button variant="outline" size="sm" disabled={loading || busy} onClick={() => setReload(value => value + 1)}><RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh billing</Button>
      </div>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
      {message && <Notice role="status">{message}</Notice>}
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
              <Stat label="Current period" value={`${day(subscription.period_start)} – ${day(subscription.period_end)}`} detail={ended ? 'Ended' : subscription.cancel_at_period_end ? `Ends ${day(subscription.period_end)}` : `Renews ${day(subscription.period_end)}`} />
              <Stat label="Renewal" value={subscription.auto_renew ? 'Automatic' : 'Manual'} detail={subscription.auto_renew ? 'Charged to your saved payment method' : 'Pay each renewal invoice on this page'} />
            </div>
            {!subscription.can_access && <Notice tone="danger">HR access is unavailable. Your records are retained; you can manage billing here.</Notice>}
            {subscription.trial_end && <Notice>Trial ends {day(subscription.trial_end)}. A trial never automatically becomes a paid subscription.</Notice>}
            {subscription.grace_end && <Notice tone="warn">Payment grace period ends {day(subscription.grace_end)}.</Notice>}
            {ended ? <Notice tone="warn">Cancellation has taken effect. Choose a free plan or start a new paid term below.</Notice> : subscription.cancel_at_period_end && <Notice tone="warn">Cancellation is scheduled for the end of this period.</Notice>}
            {subscription.pending_plan && <Notice><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">Scheduled: {subscription.pending_plan.name}, {subscription.pending_seat_quantity} seats, from {day(subscription.period_end)}.</p><p className="mt-0.5 text-muted-foreground">New and restored assignments must fit this pending capacity.</p></div><Button variant="outline" size="sm" disabled={busy} onClick={() => void action('products/hr/changes', { clear: true }, 'Scheduled change removed.')}>Remove scheduled change</Button></div></Notice>}
            {Object.keys(subscription.usage.quantities).length > 0 && <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Usage this period</h3><p className="text-xs text-muted-foreground">Only successfully created records count.</p></div>
              <ul className="mt-2 divide-y rounded-lg border">{Object.entries(subscription.usage.quantities).map(([feature, quantity]) => { const included = subscription.plan.features[feature]?.included_units ?? null; return <li className="px-4 py-3 text-sm" key={feature}>
                <div className="flex items-center justify-between gap-3"><span>{usageName(feature)}</span><span className="tabular-nums text-muted-foreground">{included !== null ? `${quantity} of ${included} included` : `${quantity} · unlimited`}</span></div>
                {included !== null && <Meter used={quantity} total={included} />}
              </li>; })}</ul>
            </div>}
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button variant="outline" size="sm" disabled={busy || (!subscription.has_payment_method && !subscription.auto_renew) || subscription.cancel_at_period_end} onClick={() => void action('products/hr/renewal-preference', { auto_renew: !subscription.auto_renew }, 'Renewal preference updated.')}>{subscription.auto_renew ? 'Turn off automatic renewal' : 'Turn on automatic renewal'}</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void selectOrganization(activeOrganizationId)}>Refresh HR access</Button>
              {subscription.cancel_at_period_end
                ? <Button className="sm:ml-auto" variant="outline" size="sm" disabled={busy || ended} onClick={() => void action('products/hr/cancellation', { cancel: false }, 'Cancellation removed.')}>Keep subscription</Button>
                : <Button className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:ml-auto" variant="ghost" size="sm" disabled={busy || ended} onClick={() => void action('products/hr/cancellation', { cancel: true }, 'Cancellation scheduled.')}>Cancel at period end</Button>}
            </div>
          </> : <p className="text-sm">HR is not activated. <Link className="font-medium text-primary underline" to="/organization/products/hr">Set up HR</Link> to start on the free plan, or choose a plan below.</p>}
        </Section>

        <Section title={subscription && !ended ? 'Change plan' : 'Choose a plan'} icon={Layers} description="Prices are monthly in NGN. Paid plan changes take effect at renewal without proration. Your existing access remains until you confirm a change.">
          {hrPlans.length ? <div role="radiogroup" aria-label="HR plan" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hrPlans.map(plan => <PlanCard key={plan.plan_id} plan={plan} checked={planId === plan.plan_id} current={subscription?.plan.plan_id === plan.plan_id && !ended} trialUsed={Boolean(subscription?.trial_used)} disabled={busy}
              onChoose={() => { setPlanId(plan.plan_id); setQuote(null); setSeats(String(Math.max(plan.included_seats, subscription?.seats_used || 1))); }} />)}
          </div> : <p className="text-sm text-muted-foreground">No plans are available right now.</p>}
          <div className="grid items-end gap-4 sm:grid-cols-[12rem_1fr]">
            <div className="space-y-2"><Label htmlFor="billing-seats">Product seats</Label><Input id="billing-seats" type="number" inputMode="numeric" min={Math.max(1, selected?.included_seats || 1)} max={selected?.max_seats || undefined} value={seats} disabled={busy} onChange={event => { setSeats(event.target.value); setQuote(null); }} /></div>
            <p className="pb-2 text-sm text-muted-foreground">{selected ? `${selected.included_seats} included; each additional seat costs ${money(selected.seat_amount_minor, selected.currency)} per month${selected.max_seats !== null ? `, up to ${selected.max_seats} seats` : ''}.` : 'Choose a plan to see seat pricing.'}</p>
          </div>
          {selected && Object.entries(selected.features).some(([, value]) => value.enabled) && <ul className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">{Object.entries(selected.features).filter(([, value]) => value.enabled).map(([key, value]) => <li className="flex gap-2" key={key}><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>{featureName(key)}{value.included_units !== null ? ` · ${value.included_units} included per period` : ''}{value.unit_amount_minor > 0 ? ` · ${money(value.unit_amount_minor, selected.currency)} per additional` : ''}{value.hard_limit !== null ? ` · limit ${value.hard_limit}` : ''}</span></li>)}</ul>}
          <div className="flex justify-end border-t pt-4"><Button disabled={busy || !data.plans.length} onClick={() => void review()}>Review plan and price</Button></div>
        </Section>

        <Section title="Payment method" icon={CreditCard}>
          {data.providers.length ? <>
            <div className="max-w-md space-y-2"><Label htmlFor="billing-provider">Payment provider</Label><select id="billing-provider" value={provider} className={selectClass} onChange={event => { setProvider(event.target.value); setAutoRenew(false); }}>{data.providers.map(row => <option key={row.provider_key} value={row.provider_key}>{row.name}{row.mode === 'test' ? ' (test mode)' : ''}</option>)}</select></div>
            <label className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${configuredProvider?.automatic_renewal_available ? 'cursor-pointer' : 'opacity-70'}`}><input className="mt-0.5 h-4 w-4 accent-[#8B0000]" type="checkbox" checked={autoRenew} disabled={!configuredProvider?.automatic_renewal_available} onChange={event => setAutoRenew(event.target.checked)} /><span>I agree to automatic monthly renewal, including my selected seats and any metered usage charges, if this payment method supports reusable authorization.</span></label>
            {configuredProvider && !configuredProvider.automatic_renewal_available && <p className="text-sm text-muted-foreground">Automatic renewal is not available with {configuredProvider.name}. Pay each renewal invoice from this page before the grace period ends.</p>}
            <p className="text-xs text-muted-foreground">You can turn off automatic renewal at any time. Without consent or a reusable authorization, renewal requires another checkout payment.</p>
          </> : <p className="text-sm text-muted-foreground">Online payment is not configured. Free plan management remains available.</p>}
          {checkout && <Notice tone={checkout.status === 'succeeded' ? 'info' : 'warn'}><div className="flex flex-wrap items-center justify-between gap-3"><p>Payment status: <span className="font-medium">{sentence(checkout.status)}</span></p><div className="flex flex-wrap gap-2">{checkout.checkout_url && <a className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary/90" href={checkout.checkout_url}>Continue to {configuredProvider?.name || 'payment provider'}</a>}<Button variant="outline" size="sm" disabled={busy} onClick={() => void action(`payments/${encodeURIComponent(checkout.reference)}/verify`, {}, 'Payment checked.')}>Check this payment</Button></div></div></Notice>}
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
                {data.payments.filter(payment => payment.invoice_id === invoice.invoice_id).map(payment => <div className="flex flex-wrap items-center gap-3" key={payment.payment_id}><p>{sentence(payment.provider_key)} · {sentence(payment.status)}{payment.automatic ? ' · automatic' : ''}{payment.mode === 'test' ? ' · test mode, no money moved' : ''}</p>{payment.status !== 'succeeded' && <Button variant="outline" size="sm" disabled={busy} onClick={() => void action(`payments/${payment.reference}/verify`, {}, 'Payment checked.')}>Check payment status</Button>}</div>)}
                {invoice.status === 'open' && <Button size="sm" disabled={busy || !provider} onClick={() => void action(`invoices/${invoice.invoice_id}/payments`, { provider_key: provider, auto_renew: autoRenew }, 'Checkout opened.')}>Pay {money(invoice.amount_minor, invoice.currency)}</Button>}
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
      {quote && <Dialog open onOpenChange={open => { if (!open && !busy) setQuote(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Confirm {quote.plan.name}</DialogTitle><DialogDescription>{quote.seats} product seats. {quote.effective_at ? `Change takes effect ${day(quote.effective_at)} without proration.` : 'A paid term starts only after your payment is verified.'}</DialogDescription></DialogHeader>
        <dl className="divide-y rounded-lg border text-sm">{quote.lines.map((line, index) => <div key={index} className="flex justify-between gap-3 px-4 py-2"><dt>{line.description}</dt><dd className="tabular-nums">{money(line.amount_minor, quote.currency)}</dd></div>)}<div className="flex justify-between gap-3 bg-muted/40 px-4 py-2 font-semibold"><dt>Total per month</dt><dd className="tabular-nums">{money(quote.amount_minor, quote.currency)}</dd></div></dl>
        <p className="text-xs text-muted-foreground">Metered usage may add the rates shown on the plan to a renewal invoice. Assignments and HR permissions remain separate from this subscription.</p>
        <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" disabled={busy} onClick={() => setQuote(null)}>Back</Button>{quote.trial_available && <Button disabled={busy} variant="outline" onClick={() => void action('products/hr/trial', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Trial started.')}>Start {quote.plan.trial_days}-day trial</Button>}{quote.effective_at || quote.amount_minor === 0 ? <Button disabled={busy} onClick={() => void action('products/hr/changes', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Plan selection saved.')}>{quote.effective_at ? 'Schedule change at renewal' : 'Use free plan'}</Button> : <Button disabled={busy || !provider} onClick={() => void action('products/hr/checkout', { plan_id: quote.plan.plan_id, seats: quote.seats, provider_key: provider, auto_renew: autoRenew }, 'Checkout opened.')}>Continue to payment</Button>}</div>
      </DialogContent></Dialog>}
    </main>
  </div>;
}
