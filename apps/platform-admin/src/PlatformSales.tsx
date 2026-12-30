import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';
import { isAuthorizationChange } from './authorizationChange';
import type { PlatformIdentity } from './PlatformApp';
import DemoTriage from './DemoTriage';
import SalesCopies from './SalesCopies';

// Demo and sales requests sent from the public marketing sites.
export type DemoRequest = {
  request_id: string; topic: 'demo' | 'sales'; product_key: string | null; full_name: string | null; email: string | null; company: string; team_size: string; country: string;
  phone: string | null; message: string | null; status: 'new' | 'contacted' | 'closed'; staff_note: string | null; closed_at: string | null; redacted_at: string | null; created_at: string;
};
const statuses = [['new', 'New'], ['contacted', 'Contacted'], ['closed', 'Closed']] as const;
const time = (value: string) => new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function RequestCard({ row, canManage, onSaved, fail, onAuthorizationChanged }: { row: DemoRequest; canManage: boolean; onSaved: () => void; fail: (cause: unknown) => void; onAuthorizationChanged: () => void }) {
  const [note, setNote] = useState(row.staff_note || ''), [saving, setSaving] = useState(false);
  const save = async (body: Record<string, string>, success: string) => {
    setSaving(true);
    try { await api.patch('platform/sales/requests', row.request_id, body); notify.success(success); onSaved(); }
    catch (cause) { fail(cause); }
    finally { setSaving(false); }
  };
  const redacted = Boolean(row.redacted_at);
  return <section aria-labelledby={`request-${row.request_id}`} className="space-y-3 rounded-md border p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 id={`request-${row.request_id}`} className="font-medium">{row.company} · {row.topic === 'demo' ? 'Demo' : 'Sales question'}</h3>
        <p className="text-sm text-muted-foreground">{time(row.created_at)} · {row.team_size} people · {row.country}{row.product_key ? ` · ${row.product_key.toUpperCase()}` : ''}</p></div>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${row.status === 'new' ? 'bg-primary text-white' : 'bg-muted'}`}>{statuses.find(([key]) => key === row.status)?.[1]}</span>
    </div>
    {redacted ? <p className="text-sm text-muted-foreground">Personal details were removed a year after this request was closed.</p> : <>
      <p className="text-sm"><span className="font-medium">{row.full_name}</span> · <a className="text-primary underline" href={`mailto:${row.email}`}>{row.email}</a>{row.phone ? ` · ${row.phone}` : ''}</p>
      {row.message && <p className="whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">{row.message}</p>}
      {canManage ? <form noValidate className="space-y-2" onSubmit={event => { event.preventDefault(); void save({ staff_note: note }, 'Note saved.'); }}>
        <Label htmlFor={`note-${row.request_id}`}>Staff note</Label>
        <textarea id={`note-${row.request_id}`} rows={2} maxLength={2000} className="block w-full rounded-md border bg-background px-3 py-2 text-sm" value={note} onChange={event => setNote(event.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={saving || note === (row.staff_note || '')}>Save note</Button>
          {statuses.filter(([key]) => key !== row.status).map(([key, label]) => <Button key={key} type="button" size="sm" variant={key === 'contacted' ? 'default' : 'ghost'} disabled={saving} onClick={() => void save({ status: key }, `Marked as ${label.toLowerCase()}.`)}>Mark as {label.toLowerCase()}</Button>)}
          <DemoTriage requestId={row.request_id} company={row.company} onAuthorizationChanged={onAuthorizationChanged} />
        </div>
      </form> : row.staff_note && <p className="text-sm"><span className="font-medium">Note:</span> {row.staff_note}</p>}
    </>}
  </section>;
}

export default function PlatformSales({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.sales.manage');
  const [status, setStatus] = useState<string>('new'), [search, setSearch] = useState(''), [query, setQuery] = useState('');
  const [rows, setRows] = useState<DemoRequest[]>([]), [counts, setCounts] = useState<Record<string, number>>({}), [loading, setLoading] = useState(true), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const fail = useCallback((cause: unknown) => { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else notify.error(getErrorMessage(cause)); }, [onAuthorizationChanged]);
  useEffect(() => {
    const request = ++sequence.current; setLoading(true); setError('');
    document.title = 'Demo requests | STECHAD internal administration';
    void api.get('platform/sales/requests', { ...(status ? { status } : {}), ...(query ? { search: query } : {}), limit: 100 })
      .then(response => { if (request === sequence.current) { setRows(response.data.requests); setCounts(response.data.counts); } })
      .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); })
      .finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current = request + 1; };
  }, [status, query, reload, onAuthorizationChanged]);
  return <Card><CardHeader><h1 tabIndex={-1} className="text-2xl font-semibold">Demo requests</h1></CardHeader><CardContent className="space-y-6">
    <p className="text-sm text-muted-foreground">Requests from the public website. Reply within one working day, then mark the request as contacted. Personal details are removed a year after a request is closed.</p>
    {identity.permissions.includes('platform.sales.settings') && <SalesCopies onAuthorizationChanged={onAuthorizationChanged} />}
    <div className="flex flex-wrap items-end gap-3">
      <div role="radiogroup" aria-label="Status" className="flex flex-wrap gap-2">{[...statuses, ['', 'All'] as const].map(([key, label]) => <Button key={key || 'all'} type="button" role="radio" aria-checked={status === key} size="sm" variant={status === key ? 'default' : 'outline'} onClick={() => setStatus(key)}>{label}{key && counts[key] !== undefined ? ` (${counts[key]})` : ''}</Button>)}</div>
      <form noValidate className="flex min-w-0 flex-1 items-end gap-2" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); }}>
        <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="sales-search">Company, name or email</Label><Input id="sales-search" value={search} onChange={event => setSearch(event.target.value)} /></div>
        <Button variant="outline">Search</Button>
      </form>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p role="status">Loading demo requests…</p> : !rows.length ? <p className="text-sm">No requests here.</p>
      : <div className="space-y-3">{rows.map(row => <RequestCard key={`${row.request_id}:${row.status}:${row.staff_note}`} row={row} canManage={canManage} fail={fail} onAuthorizationChanged={onAuthorizationChanged} onSaved={() => setReload(value => value + 1)} />)}</div>}
  </CardContent></Card>;
}
