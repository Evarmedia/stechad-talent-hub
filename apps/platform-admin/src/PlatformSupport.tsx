import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { PlatformIdentity } from './PlatformApp';

export type SupportGrant = { grant_id: string; organization_id: string; reason: string; duration_minutes: number; status: 'pending' | 'active' | 'expired' | 'rejected' | 'revoked' | 'cancelled'; requested_at: string; decided_at: string | null; expires_at: string | null; ended_at: string | null; organization: { organization_id: string; name: string; slug: string } | null };
const authCodes = ['MFA_SETUP_REQUIRED', 'MFA_REQUIRED', 'MFA_EXPIRED', 'SESSION_UPGRADE_REQUIRED', 'PLATFORM_ACCESS_DENIED'];
const resources = [['overview', 'Overview'], ['people', 'People'], ['departments', 'Departments'], ['leave-requests', 'Leave requests'], ['audit-log', 'Audit log']] as const;
type Resource = typeof resources[number][0];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const time = (value: string | null) => value ? new Date(value).toLocaleString() : '—';

export default function PlatformSupport({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canRequest = identity.permissions.includes('platform.support.request');
  const [grants, setGrants] = useState<SupportGrant[]>([]), [loading, setLoading] = useState(true), [reload, setReload] = useState(0);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [organization, setOrganization] = useState(''), [duration, setDuration] = useState('60'), [invalid, setInvalid] = useState(''), [requesting, setRequesting] = useState(false);
  const [ending, setEnding] = useState<SupportGrant | null>(null);
  const [viewing, setViewing] = useState<{ grant: SupportGrant; resource: Resource; data: unknown } | null>(null), [reading, setReading] = useState(false);
  const sequence = useRef(0), readSequence = useRef(0);
  const fail = useCallback((cause: unknown) => { if (authCodes.includes((cause as { code?: string }).code || '')) onAuthorizationChanged(); else setError(getErrorMessage(cause)); }, [onAuthorizationChanged]);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    document.title = 'Support access | STECHAD internal administration';
    void api.get('platform/support-access').then(response => { if (request === sequence.current) setGrants(response.data.grants); }).catch(cause => { if (request === sequence.current) fail(cause); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [reload, fail]);
  const open = (grant: SupportGrant, resource: Resource) => {
    const request = ++readSequence.current; setReading(true); setError('');
    void api.get(`platform/support-access/${grant.grant_id}/${resource}`).then(response => { if (request === readSequence.current) setViewing({ grant, resource, data: response.data.data }); })
      .catch(cause => { if (request === readSequence.current) { setViewing(null); fail(cause); setReload(value => value + 1); } })
      .finally(() => { if (request === readSequence.current) setReading(false); });
  };
  const validate = () => {
    const field = !uuid.test(organization.trim()) ? 'support-organization' : !/^\d+$/.test(duration) || Number(duration) < 15 || Number(duration) > 60 ? 'support-duration' : '';
    setInvalid(field); if (field) { document.getElementById(field)?.focus(); return false; } return true;
  };
  return <Card><CardHeader><h1 tabIndex={-1} className="text-2xl font-semibold">Support access</h1></CardHeader><CardContent className="space-y-6">
    <p className="text-sm text-muted-foreground">Support access is read-only HR data for one organization. Its owner or an admin must approve each request, access lasts at most 60 minutes, and every step is recorded in both audit logs. The customer can revoke access at any time.</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}{message && <p role="status">{message}</p>}
    {canRequest && <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="support-organization">Organization ID</Label><Input id="support-organization" value={organization} aria-invalid={invalid === 'support-organization'} onChange={event => setOrganization(event.target.value)} /></div>
      <div className="w-32 space-y-2"><Label htmlFor="support-duration">Minutes (15–60)</Label><Input id="support-duration" type="number" min="15" max="60" step="1" value={duration} aria-invalid={invalid === 'support-duration'} onChange={event => setDuration(event.target.value)} /></div>
      <Button onClick={() => { setMessage(''); if (validate()) setRequesting(true); }}>Request access</Button>
    </div>}
    {invalid && <p role="alert" className="text-destructive">{invalid === 'support-organization' ? 'Enter a valid organization ID.' : 'Enter a duration from 15 to 60 minutes.'}</p>}
    <section className="space-y-3" aria-labelledby="support-grants-heading">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="support-grants-heading" className="text-xl font-semibold">Your requests</h2><Button variant="ghost" disabled={loading} onClick={() => setReload(value => value + 1)}>Refresh</Button></div>
      {loading && <p role="status">Loading support access…</p>}
      {!loading && !grants.length && <p className="text-sm">You have no support access requests.</p>}
      {grants.map(grant => <section key={grant.grant_id} className="space-y-2 rounded-md border p-4">
        <h3 className="font-medium">{grant.organization?.name || grant.organization_id} · {grant.status}</h3>
        <p className="break-words text-sm">{grant.reason}</p>
        <p className="text-sm">Requested {time(grant.requested_at)} · {grant.duration_minutes} minutes{grant.status === 'active' ? ` · ends ${time(grant.expires_at)}` : ''}</p>
        {canRequest && grant.status === 'active' && <div className="flex flex-wrap gap-2">{resources.map(([key, label]) => <Button key={key} variant="outline" disabled={reading} aria-pressed={viewing?.grant.grant_id === grant.grant_id && viewing.resource === key} onClick={() => open(grant, key)}>{label}</Button>)}</div>}
        {canRequest && ['pending', 'active'].includes(grant.status) && <Button variant="outline" onClick={() => setEnding(grant)}>{grant.status === 'pending' ? 'Cancel request' : 'End access now'}</Button>}
      </section>)}
    </section>
    {reading && <p role="status">Loading organization data…</p>}
    {viewing && <section className="space-y-2" aria-labelledby="support-data-heading"><h2 id="support-data-heading" className="text-xl font-semibold">{viewing.grant.organization?.name || viewing.grant.organization_id}: {resources.find(([key]) => key === viewing.resource)?.[1]}</h2><pre tabIndex={0} className="max-h-[60dvh] overflow-auto rounded-md border bg-muted p-3 text-xs">{JSON.stringify(viewing.data, null, 2)}</pre></section>}
    {requesting && <ReasonDialog title="Request support access" description={`Ask ${organization.trim()} for ${duration} minutes of read-only access. The organization's owners and admins see your reason and decide.`} action="Send request" onClose={() => setRequesting(false)} onConfirm={async reason => {
      try { await api.post(`platform/organizations/${encodeURIComponent(organization.trim())}/support-access`, { reason, duration_minutes: Number(duration) }); setMessage('Request sent. Access starts when the organization approves it.'); setOrganization(''); setReload(value => value + 1); }
      catch (cause) { if (authCodes.includes((cause as { code?: string }).code || '')) onAuthorizationChanged(); throw cause; }
    }} />}
    {ending && <ReasonDialog title={ending.status === 'pending' ? 'Cancel support request' : 'End support access'} description={`Stop access to ${ending.organization?.name || ending.organization_id}. You would need a new approval to read its data again.`} action={ending.status === 'pending' ? 'Cancel request' : 'End access'} requireReason={false} onClose={() => setEnding(null)} onConfirm={async () => {
      try { await api.request(`/platform/support-access/${ending.grant_id}`, { method: 'DELETE' }); if (viewing?.grant.grant_id === ending.grant_id) setViewing(null); setMessage('Support access closed.'); setReload(value => value + 1); }
      catch (cause) { if (authCodes.includes((cause as { code?: string }).code || '')) onAuthorizationChanged(); throw cause; }
    }} />}
  </CardContent></Card>;
}
