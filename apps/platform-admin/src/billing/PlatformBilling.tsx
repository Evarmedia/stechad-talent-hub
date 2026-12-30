import { useCallback, useEffect, useRef, useState } from 'react';
import { isAuthorizationChange } from '../authorizationChange';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import PaymentProviders from './PaymentProviders';
import PlanCatalog from './PlanCatalog';
import MovePreview, { type Preview } from './MovePreview';
import OrganizationBillingPanel from './OrganizationBillingPanel';
import OrganizationPicker from '../OrganizationPicker';
import { useOrganizationParam } from '../organizations';
import type { PlatformIdentity } from '../PlatformApp';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';
import { type BillingSummary, type Feature, type Plan, featureNames, money, planKeyFor } from '@stechad/platform-client/contracts/billing';
const keys = Object.keys(featureNames);
// Features newer than some saved plans. A plan that doesn't mention one has it, unless it is the free plan (the server's rule).
const later = ['hr.talent_page', 'hr.ai', 'hr.payroll'];
// The server refuses payroll on the free plan, so it can't be ticked or sent there. AI there needs a limit of its own.
const paidOnly = (planKey: string, key: string) => planKey === 'free' && key === 'hr.payroll';
const FREE_AI_LIMIT = 20;
// What a metered feature takes. Payroll has no hard limit, because a limit must never stop people being paid.
type Meter = 'included_units' | 'hard_limit' | 'unit_amount_minor';
const priced: Record<string, Meter[]> = { 'hr.projects': ['included_units', 'hard_limit', 'unit_amount_minor'], 'hr.recruitment': ['included_units', 'hard_limit', 'unit_amount_minor'], 'hr.payroll': ['included_units', 'unit_amount_minor'] };
const meterLabel = (key: string, field: Meter) => key === 'hr.payroll' ? field === 'unit_amount_minor' ? 'Price per person paid (kobo)' : 'People included each month (blank means none)' : field === 'unit_amount_minor' ? 'Overage price per creation (kobo)' : `${field.replace(/_/g, ' ')} (blank means unlimited)`;
// A new plan (no existing key) takes its key from the name; a new version keeps its plan's key.
// An edit changes one existing version in place; a version in use keeps every term but its name.
type Draft = Omit<Plan, 'plan_id' | 'product_key' | 'visibility' | 'available' | 'in_use'> & { existing_key: boolean; edit?: { plan_id: string; name: string; in_use: boolean } };
const empty = (): Draft => ({ existing_key: false, plan_key: '', version: 1, name: '', currency: 'NGN', base_amount_minor: 0, seat_amount_minor: 0, included_seats: 5, max_seats: null, trial_days: 14, grace_days: 7, features: Object.fromEntries(keys.map(key => [key, { enabled: true, included_units: null, hard_limit: null, unit_amount_minor: 0 }])) });
const editOf = (plan: Plan): Draft => ({ ...draftOf(plan, [plan]), version: plan.version, edit: { plan_id: plan.plan_id, name: plan.name, in_use: plan.in_use !== false } });
const draftOf = (plan: Plan, all: Plan[]): Draft => ({ existing_key: true, plan_key: plan.plan_key, version: Math.max(...all.filter(row => row.plan_key === plan.plan_key).map(row => row.version)) + 1, name: plan.name, currency: plan.currency, base_amount_minor: plan.base_amount_minor, seat_amount_minor: plan.seat_amount_minor, included_seats: plan.included_seats, max_seats: plan.max_seats, trial_days: plan.trial_days, grace_days: plan.grace_days, features: { ...empty().features, ...Object.fromEntries(later.map(key => [key, { ...empty().features[key], enabled: plan.plan_key !== 'free' }])), ...structuredClone(plan.features) } });
export default function PlatformBilling({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  // Someone who may only view plans gets the plan list and nothing about providers or customers.
  const canView = identity.permissions.includes('platform.billing.read');
  const [plans, setPlans] = useState<Plan[]>([]), [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [reload, setReload] = useState(0);
  const [error, setError] = useState(''), [invalid, setInvalid] = useState('');
  const [organization, setOrganization, resolving] = useOrganizationParam(onAuthorizationChanged, canView), [organizationData, setOrganizationData] = useState<BillingSummary | null>(null);
  const [removing, setRemoving] = useState<Plan | null>(null), [unmoving, setUnmoving] = useState<Plan | null>(null);
  const [moving, setMoving] = useState<{ plan: Plan; preview: Preview | null } | null>(null);
  const openMove = (plan: Plan) => {
    setMoving({ plan, preview: null });
    void api.get(`platform/billing/plans/${plan.plan_id}/move`).then(response => setMoving(current => current?.plan.plan_id === plan.plan_id ? { plan, preview: response.data } : current)).catch(cause => { setMoving(null); if (isAuthorizationChange(cause)) onAuthorizationChanged(); else notify.error(getErrorMessage(cause)); });
  };
  const [target, setTarget] = useState<Plan | null>(null), [status, setStatus] = useState<'active' | 'suspended' | null>(null), [legacy, setLegacy] = useState<boolean | null>(null);
  const sequence = useRef(0), organizationSequence = useRef(0);
  const canManage = identity.permissions.includes('platform.billing.manage'), canProvision = identity.permissions.includes('platform.billing.provision');
  const fail = useCallback((cause: unknown) => { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); }, [onAuthorizationChanged]);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    void api.get('platform/billing/plans').then(response => { if (request === sequence.current) setPlans(response.data.plans); }).catch(cause => { if (request === sequence.current) fail(cause); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [reload, fail]);
  const organizationId = organization?.organization_id || '', organizationName = organization?.name || '';
  const loadOrganization = useCallback(async () => {
    if (!organizationId) return;
    const request = ++organizationSequence.current, pageRequest = sequence.current; setBusy(true); setOrganizationData(null);
    try { const response = await api.get(`platform/organizations/${encodeURIComponent(organizationId)}/billing`); if (request === organizationSequence.current && pageRequest === sequence.current) setOrganizationData(response.data); }
    catch (cause) { if (request === organizationSequence.current && pageRequest === sequence.current) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else notify.error(getErrorMessage(cause)); } }
    finally { if (request === organizationSequence.current && pageRequest === sequence.current) setBusy(false); }
  }, [organizationId, onAuthorizationChanged]);
  useEffect(() => { organizationSequence.current++; setOrganizationData(null); setStatus(null); setLegacy(null); setBusy(false); if (organizationId) void loadOrganization(); }, [organizationId, loadOrganization]);
  const numeric = (field: keyof Draft, label: string, nullable = false) => <div className="space-y-2"><Label htmlFor={`plan-${field}`}>{label}</Label><Input id={`plan-${field}`} type="number" min="0" step="1" value={draft?.[field] === null ? '' : String(draft?.[field] ?? '')} aria-invalid={invalid === field} onChange={event => setDraft(current => current && ({ ...current, [field]: nullable && !event.target.value ? null : Number(event.target.value) }))} /></div>;
  const updateFeature = (key: string, value: Partial<Feature>) => setDraft(current => current && ({ ...current, features: { ...current.features, [key]: { ...current.features[key], ...value } } }));
  return <Card><CardHeader><h1 className="text-2xl font-semibold">{canView ? 'Platform billing' : 'Plans and prices'}</h1></CardHeader><CardContent className="space-y-6">
    {loading && <p role="status">Loading billing plans…</p>}{error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="flex flex-wrap items-start justify-between gap-3"><p className="max-w-2xl text-sm text-muted-foreground">{canView ? 'Plan versions and invoice prices are retained. Publishing a version changes no existing subscription. Billing controls grant no HR assignment or access.' : 'What STECHAD sells and what it costs. Customers on an older version keep its price.'}</p>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={loading} onClick={() => setReload(value => value + 1)}>Refresh plans</Button>{canManage && <Button onClick={() => { setDraft(empty()); setInvalid(''); }}>Publish a new plan</Button>}</div></div>
    {!loading && <PlanCatalog plans={plans} canManage={canManage} onNewVersion={plan => { setDraft(draftOf(plan, plans)); setInvalid(''); }} onAvailability={setTarget} onEdit={plan => { setDraft(editOf(plan)); setInvalid(''); }} onDelete={setRemoving} onMove={openMove} onCancelMove={setUnmoving} />}
    {canView && <><PaymentProviders canManage={canManage} onAuthorizationChanged={onAuthorizationChanged} />
    <section className="space-y-4" aria-labelledby="organization-billing"><h2 id="organization-billing" className="text-xl font-semibold">Organization billing</h2>
      <OrganizationPicker id="billing-organization" value={organization} onChange={setOrganization} onAuthorizationChanged={onAuthorizationChanged} disabled={busy} />
      {(busy || resolving) && <p role="status" className="text-sm text-muted-foreground">Loading organization billing…</p>}
      {!organization && !resolving && <p className="text-sm text-muted-foreground">Choose an organization to see its subscriptions, invoices and access controls.</p>}
      {organizationData && <OrganizationBillingPanel data={organizationData} canProvision={canProvision} onLegacy={setLegacy} onStatus={setStatus} />}
    </section></>}
    {target && <ReasonDialog title={`${target.available ? 'Retire' : 'Make available'} ${target.name} version ${target.version}`} description="Existing subscriptions and historical prices are preserved. Availability controls new selections only." action="Confirm availability" onClose={() => setTarget(null)} onConfirm={async reason => { try { await api.request(`platform/billing/plans/${target.plan_id}`, { method: 'PATCH', data: { available: !target.available, reason } }); setReload(value => value + 1); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }} />}
    {legacy !== null && <ReasonDialog title={legacy ? 'Put on Preserved legacy HR' : 'End Preserved legacy HR'}
      description={legacy
        ? `${organizationName} moves to Preserved legacy HR now: unlimited seats and a new one-month period from today. Any trial, scheduled change or cancellation is cleared and automatic renewal turns off. Unpaid checkouts and renewal invoices are voided; usage invoices stay payable. Paid time left on the current plan is dropped with no automatic refund. Refused while a payment is in progress.`
        : `${organizationName} moves to the free plan at the end of its current period. Until then nothing changes, and the organization can still buy a paid plan. Refused if more people use HR than the free plan allows. The organization can't remove this scheduled change itself.`}
      action={legacy ? 'Confirm legacy plan' : 'Confirm end of legacy'} onClose={() => setLegacy(null)}
      onConfirm={async reason => { try { await api.request(`platform/organizations/${encodeURIComponent(organizationId)}/billing/products/hr/legacy`, { method: 'PUT', data: { enabled: legacy, reason } }); notify.success(legacy ? 'Organization moved to Preserved legacy HR.' : 'Preserved legacy HR ends at the end of the current period.'); void loadOrganization(); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }} />}
    {status && <ReasonDialog title={status === 'suspended' ? 'Suspend product subscription' : 'Resume product subscription'} description={`${status === 'suspended' ? 'Everyone at' : 'People at'} ${organizationName} ${status === 'suspended' ? 'lose' : 'get back'} access to STECHAD HR. This does not clear outstanding payments or extend an expired trial or paid term.`} action="Confirm subscription status" onClose={() => setStatus(null)} onConfirm={async reason => { try { await api.request(`platform/organizations/${encodeURIComponent(organizationId)}/billing/products/hr`, { method: 'PUT', data: { status, reason } }); notify.success(status === 'suspended' ? 'Subscription suspended.' : 'Subscription resumed.'); void loadOrganization(); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }} />}
    {moving && <ReasonDialog title={`Move subscribers to ${moving.plan.name} version ${moving.plan.version}`} description="Organizations on older versions of this plan move to this version at a renewal after the notice period. They can still choose another plan or cancel before then." action="Schedule plan move" onClose={() => setMoving(null)} validate={() => Boolean(moving.preview?.moving.length)} onConfirm={async reason => { try { const response = await api.post(`platform/billing/plans/${moving.plan.plan_id}/move`, { reason }); notify.success(`${response.data.scheduled} ${response.data.scheduled === 1 ? 'organization' : 'organizations'} will move at renewal.`); setReload(value => value + 1); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }}><MovePreview preview={moving.preview} /></ReasonDialog>}
    {unmoving && <ReasonDialog title={`Cancel the move to ${unmoving.name} version ${unmoving.version}`} description={`${unmoving.moving_here} ${unmoving.moving_here === 1 ? 'organization stays' : 'organizations stay'} on their current version and get a short email. Automatic renewal paused by the move stays off until an owner turns it back on.`} action="Cancel plan move" onClose={() => setUnmoving(null)} onConfirm={async reason => { try { await api.request(`platform/billing/plans/${unmoving.plan_id}/move`, { method: 'DELETE', data: { reason } }); notify.success('Plan move canceled.'); setReload(value => value + 1); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }} />}
    {removing && <ReasonDialog title={`Delete ${removing.name} version ${removing.version}`} description="No organization has used this version, so it can be removed. This cannot be undone." action="Delete plan version" onClose={() => setRemoving(null)} onConfirm={async reason => { try { await api.request(`platform/billing/plans/${removing.plan_id}`, { method: 'DELETE', data: { reason } }); notify.success('Plan version deleted.'); setReload(value => value + 1); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }} />}
    {draft && <ReasonDialog title={draft.edit ? `Edit ${draft.edit.name} version ${draft.version}` : `Publish HR plan version ${draft.version}`} description={!draft.edit ? 'Review the monthly NGN price, seat capacity, feature limits and usage rates. This creates an immutable version; organizations choose whether to adopt it.' : draft.edit.in_use ? 'Organizations use this version, so only its name can change. Publish a new version for new prices, seats or features.' : 'No organization has used this version yet, so every term can still change.'} action={draft.edit ? 'Save plan version' : 'Publish plan version'} onClose={() => setDraft(null)} validate={() => {
      if (!draft.existing_key && (draft.plan_key === 'legacy' || plans.some(plan => plan.plan_key === draft.plan_key))) { setInvalid('duplicate'); document.getElementById('plan-name')?.focus(); return false; }
      const field = !draft.name.trim() || !/^[a-z][a-z0-9_]{0,63}$/.test(draft.plan_key) ? 'name' : ['version', 'base_amount_minor', 'seat_amount_minor', 'included_seats', 'max_seats', 'trial_days', 'grace_days'].find(key => { const value = draft[key as keyof Draft]; return value !== null && (!Number.isSafeInteger(value) || Number(value) < 0); });
      if (draft.plan_key === 'free' && draft.features['hr.ai'].enabled && !(Number(draft.features['hr.ai'].included_units) > 0)) { setInvalid('ai limit'); document.getElementById('feature-hr.ai-included_units')?.focus(); return false; }
      if (field) { setInvalid(field); document.getElementById(`plan-${field}`)?.focus(); return false; } return true;
    }} onConfirm={async reason => { const { existing_key: _existing, edit, ...plan } = draft; plan.features = Object.fromEntries(Object.entries(plan.features).map(([key, value]) => [key, paidOnly(plan.plan_key, key) ? { enabled: false, included_units: null, hard_limit: null, unit_amount_minor: 0 } : value])); try {
      if (edit) { const { plan_key: _key, version: _version, ...terms } = plan; await api.request(`platform/billing/plans/${edit.plan_id}`, { method: 'PUT', data: edit.in_use ? { name: plan.name, reason } : { ...terms, reason } }); notify.success('Plan version saved.'); }
      else { await api.post('platform/billing/products/hr/plans', { ...plan, reason }); notify.success('Plan version published. Existing subscriptions retain their prices.'); }
      setReload(value => value + 1); } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; } }}>
      <div className="space-y-2"><Label htmlFor="plan-name">Plan name</Label><Input id="plan-name" value={draft.name} aria-invalid={invalid === 'name' || invalid === 'duplicate'} aria-describedby="plan-key" maxLength={100} onChange={event => { const name = event.target.value; setDraft({ ...draft, name, plan_key: draft.existing_key ? draft.plan_key : planKeyFor(name) }); }} /><p id="plan-key" className="text-sm text-muted-foreground">Plan key: <code>{draft.plan_key || '—'}</code>{draft.existing_key ? ' (kept from the existing plan)' : ' (generated from the name)'}</p></div>
      {invalid && invalid !== 'ai limit' && <p role="alert" className="text-destructive">{invalid === 'duplicate' ? `A plan with the key ${draft.plan_key} already exists. Choose another name, or publish a new version of that plan.` : invalid === 'name' ? 'Enter a valid plan name that starts with a letter or number.' : `Enter a valid ${invalid.replace(/_/g, ' ')}.`}</p>}
      <fieldset disabled={draft.edit?.in_use} className="space-y-4 disabled:opacity-60">
      <div className="grid gap-3 sm:grid-cols-2">{draft.edit ? <div className="space-y-2"><Label htmlFor="plan-version">Version</Label><Input id="plan-version" value={draft.version} disabled /></div> : numeric('version', 'Version')}{numeric('base_amount_minor', 'Monthly base price (kobo)')}{numeric('included_seats', 'Included seats')}{numeric('max_seats', 'Maximum seats (blank means unlimited)', true)}{numeric('seat_amount_minor', 'Additional seat price (kobo)')}{numeric('trial_days', 'Trial days')}{numeric('grace_days', 'Payment grace days')}</div>
      {keys.map(key => <fieldset className="space-y-3 rounded-md border p-3" key={key}><legend>{featureNames[key]}</legend><label className="flex gap-3 text-sm"><input type="checkbox" checked={draft.features[key].enabled && !paidOnly(draft.plan_key, key)} disabled={key === 'hr.core' || paidOnly(draft.plan_key, key)} onChange={event => updateFeature(key, { enabled: event.target.checked, ...(event.target.checked && key === 'hr.ai' && draft.plan_key === 'free' && !draft.features[key].included_units ? { included_units: FREE_AI_LIMIT } : {}) })} />Include this feature{paidOnly(draft.plan_key, key) && ' (paid plans only)'}</label>{priced[key] && !paidOnly(draft.plan_key, key) && <div className="grid gap-3 sm:grid-cols-2">{priced[key].map(field => <div className="space-y-2" key={field}><Label htmlFor={`feature-${key}-${field}`}>{meterLabel(key, field)}</Label><Input type="number" min="0" step="1" id={`feature-${key}-${field}`} value={draft.features[key][field] ?? ''} onChange={event => updateFeature(key, { [field]: !event.target.value && field !== 'unit_amount_minor' ? null : Number(event.target.value) })} /></div>)}</div>}{key === 'hr.payroll' && !paidOnly(draft.plan_key, key) && <p className="text-sm text-muted-foreground">Without a price, nobody is charged for paying people. Payroll has no hard limit, so a plan can never stop anyone's pay. People paid outside STECHAD cost nothing.</p>}{key === 'hr.ai' && <div className="space-y-2 sm:max-w-xs"><Label htmlFor="feature-hr.ai-included_units">AI requests per organization a month {draft.plan_key === 'free' ? '(needed on the free plan)' : '(blank uses the platform default)'}</Label><Input type="number" min="0" step="1" id="feature-hr.ai-included_units" aria-invalid={invalid === 'ai limit'} value={draft.features[key].included_units ?? ''} onChange={event => updateFeature(key, { included_units: event.target.value ? Number(event.target.value) : null })} />{invalid === 'ai limit' && <p role="alert" className="text-sm text-destructive">AI on the free plan needs a monthly limit of at least 1 request.</p>}</div>}</fieldset>)}
      </fieldset>
    </ReasonDialog>}
  </CardContent></Card>;
}
