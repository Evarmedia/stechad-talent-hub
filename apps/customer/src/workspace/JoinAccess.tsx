import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';

type JoinCode = { enabled: boolean; join_code: string | null; rotated_at: string | null };
type JoinRequest = { request_id: string; created_at: string; user?: { email: string; first_name?: string; last_name?: string } };
const personName = (row: JoinRequest) => [row.user?.first_name, row.user?.last_name].filter(Boolean).join(' ') || row.user?.email || 'Unknown person';

// Owners and admins share a join code; each request waits for their approval and grants membership only.
export default function JoinAccess({ base, onMembersChanged }: { base: string; onMembersChanged: () => void }) {
  const [code, setCode] = useState<JoinCode | null>(null);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'rotate' | 'disable' | null>(null);
  const [decision, setDecision] = useState<{ request: JoinRequest; action: 'approve' | 'reject' } | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setError('');
    try {
      const [current, pending] = await Promise.all([api.get(`${base}/join-code`), api.get(`${base}/join-requests`, { status: 'pending' })]);
      if (request === sequence.current) { setCode(current.data); setRequests(pending.data.requests || []); }
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
  }, [base]);
  useEffect(() => { void load(); }, [load]);
  const enable = async () => {
    setBusy(true); setError('');
    try { setCode((await api.request(`${base}/join-code`, { method: 'PATCH', data: { enabled: true } })).data); }
    catch (cause) { setError(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  return <section className="workspace-section" aria-labelledby="join-access-title">
    <h2 id="join-access-title">Join code</h2>
    <p className="mb-4 max-w-prose text-sm text-text-muted">Share this code with people who should join. Each request waits for an owner or administrator to approve it. Approval adds them as members only; product access is assigned separately.</p>
    {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
    {code && (code.enabled && code.join_code
      ? <div className="flex flex-wrap items-center gap-3"><code className="rounded-md border border-border px-3 py-2 font-mono text-lg tracking-widest" aria-label="Join code">{code.join_code}</code>
        <Button variant="outline" disabled={busy} onClick={() => void navigator.clipboard?.writeText(code.join_code || '')}>Copy</Button>
        <Button variant="outline" disabled={busy} onClick={() => setConfirm('rotate')}>Replace code</Button>
        <Button variant="ghost" disabled={busy} onClick={() => setConfirm('disable')}>Turn off</Button></div>
      : <div className="flex flex-wrap items-center gap-3"><p className="text-sm">Joining with a code is off.</p><Button disabled={busy} onClick={() => void enable()}>Turn on join code</Button></div>)}
    <h3 className="mt-6 text-base font-semibold">Requests waiting for approval</h3>
    {requests.length ? <div className="workspace-members"><table><caption className="sr-only">Join requests waiting for approval</caption><thead><tr><th>Person</th><th>Requested</th><th>Actions</th></tr></thead><tbody>
      {requests.map((row) => <tr key={row.request_id}><td>{personName(row)}<small>{row.user?.email}</small></td><td>{new Date(row.created_at).toLocaleDateString()}</td>
        <td className="space-x-2"><Button size="sm" onClick={() => setDecision({ request: row, action: 'approve' })}>Approve</Button><Button size="sm" variant="outline" onClick={() => setDecision({ request: row, action: 'reject' })}>Decline</Button></td></tr>)}
    </tbody></table></div> : <p className="mt-2 text-sm text-text-muted">No one is waiting.</p>}
    {confirm && <ReasonDialog requireReason={false} title={confirm === 'rotate' ? 'Replace the join code' : 'Turn off the join code'} description={confirm === 'rotate' ? 'The current code stops working immediately. Requests already sent stay in the list.' : 'Nobody can send new requests until you turn it on again. Requests already sent stay in the list.'} action={confirm === 'rotate' ? 'Replace code' : 'Turn off'} onClose={() => setConfirm(null)} onConfirm={async () => {
      setCode((confirm === 'rotate' ? await api.post(`${base}/join-code/rotate`, {}) : await api.request(`${base}/join-code`, { method: 'PATCH', data: { enabled: false } })).data);
    }} />}
    {decision && <ReasonDialog requireReason={false} title={decision.action === 'approve' ? `Approve ${personName(decision.request)}` : `Decline ${personName(decision.request)}`} description={decision.action === 'approve' ? `${decision.request.user?.email} becomes a member of this organization. They get no product access until you assign it.` : `${decision.request.user?.email} will not join. They can send a new request later if the code is still on.`} action={decision.action === 'approve' ? 'Approve' : 'Decline'} onClose={() => setDecision(null)} onConfirm={async () => {
      await api.post(`${base}/join-requests/${encodeURIComponent(decision.request.request_id)}/${decision.action}`, {});
      await load(); if (decision.action === 'approve') onMembersChanged();
    }} />}
  </section>;
}
