import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationSwitcher from '../components/OrganizationSwitcher';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@stechad/ui/dialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { type BillingSummary, type Quote, type Payment, money, date } from '@stechad/platform-client/contracts/billing';
const selectClass = 'min-h-10 w-full rounded-md border bg-background px-3 py-2 text-sm';
export default function OrganizationBilling({ embedded = false }: { embedded?: boolean }) {
  const { activeOrganizationId, user, logout, selectOrganization } = useAuthContext();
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
    if (!planId || !Number.isInteger(Number(seats)) || Number(seats) < 1) { setError('Choose a plan and enter a positive whole number of seats.'); document.getElementById(!planId ? 'billing-plan' : 'billing-seats')?.focus(); return; }
    const request = sequence.current; setBusy(true); setError('');
    try { const response = await api.post(`${base}/products/hr/quote`, { plan_id: planId, seats: Number(seats) }); if (request === sequence.current) setQuote(response.data); }
    catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  return <div className="min-h-screen bg-muted/40">
    {!embedded && <header className="border-b bg-background p-4"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><span className="font-montserrat font-bold text-primary">STECHAD</span><OrganizationSwitcher /><Button variant="outline" onClick={() => void logout()}>Sign out</Button></div></header>}
    <main id="workspace-main" tabIndex={-1} className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Organization billing</h1><p className="mt-2 text-sm text-muted-foreground">Manage subscriptions, seats and payment history for this organization.</p></div><Link className="text-primary underline" to="/organization/products">Organization products</Link></div>
      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-background p-4 text-destructive">{error}</p>}
      {message && <p role="status">{message}</p>}
      {loading && <p role="status">Loading billing…</p>}
      <Button variant="outline" disabled={loading || busy} onClick={() => setReload(value => value + 1)}>Refresh billing</Button>
      {!loading && !data && <p>Billing is available to organization owners and administrators. Your global account and other organizations remain available.</p>}
      {data && <>
        <Card><CardHeader><h2 className="text-xl font-semibold">HR subscription</h2></CardHeader><CardContent className="space-y-4">
          {subscription ? <>
            <p><strong>{subscription.plan.name}</strong> · {subscription.status.replace(/_/g, ' ')}</p>
            <p>{subscription.seats_used} active seats / {subscription.seat_quantity === null ? 'unlimited preserved seats' : `${subscription.seat_quantity} purchased seats`}</p>
            <p className="text-sm">Current period: {date(subscription.period_start)} – {date(subscription.period_end)}</p>
            {subscription.trial_end && <p>Trial ends {date(subscription.trial_end)}. A trial never automatically becomes a paid subscription.</p>}
            {subscription.grace_end && <p>Payment grace period ends {date(subscription.grace_end)}.</p>}
            {!subscription.can_access && <p className="text-destructive">HR access is unavailable. Your records are retained; you can manage billing here.</p>}
            {subscription.status === 'canceled' ? <p>Cancellation has taken effect. Choose a free plan or start a new paid term below.</p> : subscription.cancel_at_period_end && <p>Cancellation is scheduled for the end of this period.</p>}
            {subscription.pending_plan && <div className="space-y-2 rounded-md border p-3"><p>Scheduled: {subscription.pending_plan.name}, {subscription.pending_seat_quantity} seats, from {date(subscription.period_end)}.</p><p className="text-sm">New and restored assignments must fit this pending capacity.</p><Button variant="outline" disabled={busy} onClick={() => void action('products/hr/changes', { clear: true }, 'Scheduled change removed.')}>Remove scheduled change</Button></div>}
            <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || subscription.status === 'canceled'} onClick={() => void action('products/hr/cancellation', { cancel: !subscription.cancel_at_period_end }, subscription.cancel_at_period_end ? 'Cancellation removed.' : 'Cancellation scheduled.')}>{subscription.cancel_at_period_end ? 'Keep subscription' : 'Cancel at period end'}</Button>
              <Button variant="outline" disabled={busy || (!subscription.has_payment_method && !subscription.auto_renew) || subscription.cancel_at_period_end} onClick={() => void action('products/hr/renewal-preference', { auto_renew: !subscription.auto_renew }, 'Renewal preference updated.')}>{subscription.auto_renew ? 'Turn off automatic renewal' : 'Turn on automatic renewal'}</Button>
              <Button variant="outline" disabled={busy} onClick={() => void selectOrganization(activeOrganizationId)}>Refresh HR access</Button></div>
            <div className="space-y-2"><h3 className="font-medium">Usage this period</h3><p className="text-sm">{date(subscription.usage.period_start)} – {date(subscription.usage.period_end)}. Only successfully created records count.</p>{Object.entries(subscription.usage.quantities).map(([feature, quantity]) => <p className="text-sm" key={feature}>{feature === 'hr.projects' ? 'HR projects created' : 'Job postings created'}: {quantity}{subscription.plan.features[feature]?.included_units !== null ? ` / ${subscription.plan.features[feature]?.included_units} included` : ' · unlimited included units'}</p>)}</div>
          </> : <p>HR is not activated. <Link className="text-primary underline" to="/organization/products">Activate HR</Link> to start on the free plan, or choose a plan below.</p>}
        </CardContent></Card>
        <Card><CardHeader><h2 className="text-xl font-semibold">Choose a plan</h2></CardHeader><CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Prices are monthly in NGN. Paid plan changes take effect at renewal without proration. Your existing access remains until you confirm a change.</p>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="billing-plan">HR plan</Label><select id="billing-plan" className={selectClass} value={planId} disabled={busy} onChange={event => { setPlanId(event.target.value); setQuote(null); const plan = data.plans.find(row => row.plan_id === event.target.value); if (plan) setSeats(String(Math.max(plan.included_seats, subscription?.seats_used || 1))); }}><option value="">Choose a plan</option>{data.plans.filter(row => row.product_key === 'hr').map(plan => <option key={plan.plan_id} value={plan.plan_id}>{plan.name} · {money(plan.base_amount_minor, plan.currency)} / month</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="billing-seats">Product seats</Label><Input id="billing-seats" type="number" min={Math.max(1, selected?.included_seats || 1)} max={selected?.max_seats || undefined} value={seats} disabled={busy} onChange={event => { setSeats(event.target.value); setQuote(null); }} /></div></div>
          {selected && <div className="space-y-2 text-sm"><p>{selected.included_seats} included seats; each additional seat costs {money(selected.seat_amount_minor)} per month{selected.max_seats !== null ? `; up to ${selected.max_seats} seats` : ''}.</p>{Object.entries(selected.features).filter(([, value]) => value.enabled).map(([key, value]) => <p key={key}>{key.replace('hr.', '')}{value.included_units !== null ? ` · ${value.included_units} included creations per period` : ''}{value.unit_amount_minor > 0 ? ` · ${money(value.unit_amount_minor)} per additional creation` : ''}{value.hard_limit !== null ? ` · hard limit ${value.hard_limit}` : ''}</p>)}</div>}
          <Button disabled={busy || !data.plans.length} onClick={() => void review()}>Review plan and price</Button>
        </CardContent></Card>
        <Card><CardHeader><h2 className="text-xl font-semibold">Payment preferences</h2></CardHeader><CardContent className="space-y-3">
          {data.providers.length ? <><Label htmlFor="billing-provider">Payment provider</Label><select id="billing-provider" value={provider} className={selectClass} onChange={event => { setProvider(event.target.value); setAutoRenew(false); }}>{data.providers.map(row => <option key={row.provider_key} value={row.provider_key}>{row.name}{row.mode === 'test' ? ' (test mode)' : ''}</option>)}</select><label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={autoRenew} disabled={!configuredProvider?.automatic_renewal_available} onChange={event => setAutoRenew(event.target.checked)} />I agree to automatic monthly renewal, including my selected seats and any metered usage charges, if this payment method supports reusable authorization.</label>{configuredProvider && !configuredProvider.automatic_renewal_available && <p className="text-xs text-text-muted">Automatic renewal is not available with {configuredProvider.name}. Pay each renewal invoice from this page before the grace period ends.</p>}<p className="text-sm text-muted-foreground">You can turn off automatic renewal at any time. Without consent or a reusable authorization, renewal requires another checkout payment.</p></> : <p>Online payment is not configured. Free plan management remains available.</p>}
          {checkout && <div className="space-y-2 rounded-md border p-3"><p>Payment status: {checkout.status}</p>{checkout.checkout_url && <a className="text-primary underline" href={checkout.checkout_url}>Continue to {configuredProvider?.name || 'payment provider'}</a>}<Button variant="outline" disabled={busy} onClick={() => void action(`payments/${encodeURIComponent(checkout.reference)}/verify`, {}, 'Payment checked.')}>Check this payment</Button></div>}
        </CardContent></Card>
        <Card><CardHeader><h2 className="text-xl font-semibold">Invoices and payments</h2></CardHeader><CardContent className="space-y-4">
          {!data.invoices.length && <p>No subscription invoices yet.</p>}
          {data.invoices.map(invoice => <details className="rounded-md border p-3" key={invoice.invoice_id}><summary className="cursor-pointer break-words">{invoice.plan_snapshot.name} · {money(invoice.amount_minor, invoice.currency)} · {invoice.status}</summary><div className="space-y-3 pt-3"><p className="break-all text-sm">Invoice {invoice.invoice_id}</p><p className="text-sm">{date(invoice.period_start)} – {date(invoice.period_end)}</p>{invoice.lines.map((line, index) => <p className="text-sm" key={index}>{line.description}: {line.quantity} × {money(line.unit_amount_minor, invoice.currency)} = {money(line.amount_minor, invoice.currency)}</p>)}{invoice.status === 'open' && <Button disabled={busy || !provider} onClick={() => void action(`invoices/${invoice.invoice_id}/payments`, { provider_key: provider, auto_renew: autoRenew }, 'Checkout opened.')}>Pay {money(invoice.amount_minor, invoice.currency)}</Button>}{data.payments.filter(payment => payment.invoice_id === invoice.invoice_id).map(payment => <div className="flex flex-wrap items-center gap-3" key={payment.payment_id}><p className="text-sm">{payment.provider_key} · {payment.status}{payment.automatic ? ' · automatic' : ''}</p>{payment.status !== 'succeeded' && <Button variant="outline" disabled={busy} onClick={() => void action(`payments/${payment.reference}/verify`, {}, 'Payment checked.')}>Check payment status</Button>}</div>)}</div></details>)}
        </CardContent></Card>
        <Card><CardHeader><h2 className="text-xl font-semibold">Subscription history</h2></CardHeader><CardContent className="space-y-2">{data.history.length ? data.history.map(row => <p className="text-sm" key={row.history_id}>{date(row.created_at)} · {row.action.replace(/\./g, ' ')}</p>) : <p>No subscription changes yet.</p>}</CardContent></Card>
      </>}
      {quote && <Dialog open onOpenChange={open => { if (!open && !busy) setQuote(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Confirm {quote.plan.name}</DialogTitle><DialogDescription>{quote.seats} product seats for {money(quote.amount_minor, quote.currency)} per month. {quote.effective_at ? `Change takes effect ${date(quote.effective_at)} without proration.` : 'A paid term starts only after your payment is verified.'}</DialogDescription></DialogHeader>
        {quote.lines.map((line, index) => <p key={index} className="text-sm">{line.description}: {money(line.amount_minor, quote.currency)}</p>)}<p className="text-sm">Metered usage may add the rates shown above to a renewal invoice. Assignments and HR permissions remain separate from this subscription.</p>
        <div className="flex flex-wrap gap-2">{quote.trial_available && <Button disabled={busy} variant="outline" onClick={() => void action('products/hr/trial', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Trial started.')}>Start {quote.plan.trial_days}-day trial</Button>}{quote.effective_at || quote.amount_minor === 0 ? <Button disabled={busy} onClick={() => void action('products/hr/changes', { plan_id: quote.plan.plan_id, seats: quote.seats }, 'Plan selection saved.')}>{quote.effective_at ? 'Schedule change at renewal' : 'Use free plan'}</Button> : <Button disabled={busy || !provider} onClick={() => void action('products/hr/checkout', { plan_id: quote.plan.plan_id, seats: quote.seats, provider_key: provider, auto_renew: autoRenew }, 'Checkout opened.')}>Continue to payment</Button>}<Button variant="ghost" disabled={busy} onClick={() => setQuote(null)}>Back</Button></div>
      </DialogContent></Dialog>}
    </main>
  </div>;
}
