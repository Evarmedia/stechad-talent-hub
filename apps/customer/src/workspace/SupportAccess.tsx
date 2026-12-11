import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';

type Grant = { grant_id: string; reason: string; duration_minutes: number; status: 'pending' | 'active' | 'expired' | 'rejected' | 'cancelled' | 'revoked'; requested_at: string; expires_at: string | null; requested_by?: { email: string; first_name?: string; last_name?: string } };
const statusText: Record<Grant['status'], string> = { pending: 'Waiting for your decision', active: 'Active', expired: 'Ended', rejected: 'Declined', cancelled: 'Withdrawn', revoked: 'Ended early' };
const time = (value: string | null) => (value ? new Date(value).toLocaleString() : '—');

// STECHAD support sees HR data only after an owner or admin approves, read-only and for at most an hour.
export default function SupportAccess({ base }: { base: string }) {
  const [grants, setGrants] = useState<Grant[]>([]);
  const [error, setError] = useState('');
  const [action, setAction] = useState<{ grant: Grant; kind: 'approve' | 'reject' | 'revoke' } | null>(null);
  const [minutes, setMinutes] = useState(60);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setError('');
    try { const grants = (await api.get(`${base}/support-access`)).data.grants || []; if (request === sequence.current) setGrants(grants); }
    catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
  }, [base]);
  useEffect(() => { void load(); }, [load]);
  const open = (grant: Grant, kind: 'approve' | 'reject' | 'revoke') => { setMinutes(grant.duration_minutes); setAction({ grant, kind }); };
  const live = grants.filter((grant) => ['pending', 'active'].includes(grant.status));
  const history = grants.filter((grant) => !['pending', 'active'].includes(grant.status)).slice(0, 10);
  const row = (grant: Grant) => <tr key={grant.grant_id}><td>{grant.requested_by?.email || 'STECHAD support'}<small>{grant.reason}</small></td><td>{statusText[grant.status]}{grant.status === 'active' && <small>Until {time(grant.expires_at)}</small>}{grant.status === 'pending' && <small>Up to {grant.duration_minutes} minutes</small>}</td>
    <td className="space-x-2">{grant.status === 'pending' && <><Button size="sm" onClick={() => open(grant, 'approve')}>Approve</Button><Button size="sm" variant="outline" onClick={() => open(grant, 'reject')}>Decline</Button></>}{grant.status === 'active' && <Button size="sm" variant="outline" onClick={() => open(grant, 'revoke')}>End access now</Button>}</td></tr>;
  return <section id="support-access" className="workspace-section" aria-labelledby="support-access-title">
    <h2 id="support-access-title">Support access</h2>
    <p className="mb-4 max-w-prose text-sm text-text-muted">STECHAD support cannot see your HR data unless an owner or administrator approves a request. Approved access is read-only, lasts at most 60 minutes, and every page they open is recorded in your audit log.</p>
    {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
    {live.length ? <div className="workspace-members"><table><caption className="sr-only">Open support access requests</caption><thead><tr><th>Request</th><th>Status</th><th>Actions</th></tr></thead><tbody>{live.map(row)}</tbody></table></div> : <p className="text-sm text-text-muted">No open requests.</p>}
    {history.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm font-medium text-primary">Past requests ({history.length})</summary><div className="workspace-members"><table><caption className="sr-only">Past support access requests</caption><thead><tr><th>Request</th><th>Status</th><th>Actions</th></tr></thead><tbody>{history.map(row)}</tbody></table></div></details>}
    {action && <ReasonDialog requireReason={false}
      title={action.kind === 'approve' ? 'Approve support access' : action.kind === 'reject' ? 'Decline support access' : 'End support access now'}
      description={action.kind === 'approve' ? `${action.grant.requested_by?.email || 'STECHAD support'} will be able to read people, departments, leave requests and the HR audit log. They cannot change anything. Reason given: ${action.grant.reason}` : action.kind === 'reject' ? 'Support will not see your HR data for this request.' : 'Support loses access immediately.'}
      action={action.kind === 'approve' ? 'Approve' : action.kind === 'reject' ? 'Decline' : 'End access'}
      validate={() => action.kind !== 'approve' || (minutes >= 15 && minutes <= action.grant.duration_minutes)}
      onClose={() => setAction(null)} onConfirm={async () => {
        await api.post(`${base}/support-access/${encodeURIComponent(action.grant.grant_id)}/${action.kind}`, action.kind === 'approve' ? { duration_minutes: minutes } : {});
        await load();
      }}>
      {action.kind === 'approve' && <label className="block text-sm" htmlFor="support-minutes">Allow access for
        <select id="support-minutes" className="mt-2 block h-10 rounded-md border border-border px-3" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
          {[...new Set([15, 30, 45, 60, action.grant.duration_minutes])].filter((value) => value <= action.grant.duration_minutes).sort((a, b) => a - b).map((value) => <option key={value} value={value}>{value} minutes</option>)}
        </select></label>}
    </ReasonDialog>}
  </section>;
}
