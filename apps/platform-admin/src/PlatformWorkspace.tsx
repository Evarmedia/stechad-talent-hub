import PlatformProducts from "./PlatformProducts";
import { isAuthorizationChange } from './authorizationChange';
import PlatformBilling from "./billing/PlatformBilling";
import PlatformSupport from "./PlatformSupport";
import PlatformSales from "./PlatformSales";
import PlatformAI from "./PlatformAI";
import PlatformPayroll from "./PlatformPayroll";
import PlatformHolidays from "./PlatformHolidays";
import PlatformRoles from "./PlatformRoles";
import GrantDialog from "./GrantDialog";
import AccountsToWatch from "./AccountsToWatch";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import api from '@stechad/platform-client/apiService';
import { notify } from '@stechad/ui/sonner';
import { getErrorMessage } from '@stechad/platform-client/errors';
import type { PlatformIdentity } from './PlatformApp';
type View = 'billing' | 'support' | 'sales' | 'ai' | 'payroll' | 'holidays' | 'products' | 'organizations' | 'users' | 'grants' | 'roles' | 'audit-log';
type Row = Record<string, string | number | boolean | string[] | Record<string, unknown>>;
type Confirmation = { title: string; description: string; payload?: Record<string, unknown> };
type PageDefinition = {
  view: View; label: string; permission: string; key: string; id: string; columns: [string, string][];
  filter?: { label: string; parameter: string; status?: boolean };
  createGrant?: boolean;
  action?: { permission: string; method: 'PATCH' | 'DELETE'; label: (row: Row) => string; available?: (row: Row) => boolean; confirmation: (row: Row) => Confirmation };
};
const longDate = (value: unknown) => new Date(String(value)).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
// A deleted organization can be restored until its purge date, unless it has already been erased.
const restorable = (row: Row) => !row.purged_at && !!row.purge_after && Date.parse(String(row.purge_after)) > Date.now();
const ORGANIZATION_STATUS: Record<string, string> = { active: 'Active', suspended: 'Suspended', deactivated: 'Deactivated by owners', archived: 'Deleted by owners' };
const pages: PageDefinition[] = [
  { view: "products", label: "Products", permission: "platform.products.read", key: "products", id: "product_key", columns: [] },
  { view: "sales", label: "Demo requests", permission: "platform.sales.read", key: "requests", id: "request_id", columns: [] },
  { view: "billing", label: "Billing", permission: "platform.plans.read", key: "plans", id: "plan_id", columns: [] },
  { view: "support", label: "Support access", permission: "platform.support.read", key: "grants", id: "grant_id", columns: [] },
  { view: "ai", label: "AI", permission: "platform.ai.read", key: "settings", id: "settings_key", columns: [] },
  { view: "payroll", label: "Payroll", permission: "platform.payroll.read", key: "settings", id: "settings_key", columns: [] },
  { view: "holidays", label: "Public holidays", permission: "platform.holidays.read", key: "holidays", id: "holiday_id", columns: [] },
  {
    view: 'organizations', label: 'Organizations', permission: 'platform.organizations.read', key: 'organizations', id: 'organization_id',
    columns: [['name','Name'],['slug','Slug'],['status','Status'],['active_member_count','Active members'],['owner_count','Owners'],['created_at','Created'],['purge_after','Deletes on']],
    filter: { label: 'Search', parameter: 'search', status: true },
    action: {
      permission: 'platform.organizations.manage', method: 'PATCH',
      // Owners can deactivate their own organization; the platform can still suspend it. Lifting that
      // suspension returns it to deactivated, so the action says so. An organization its owners
      // deleted can only be restored, until its data is erased.
      available: row => row.status !== 'archived' || restorable(row),
      label: row => `${row.status === 'archived' ? 'Restore' : row.status === 'suspended' ? (row.deactivated_at ? 'Lift suspension of' : 'Reactivate') : 'Suspend'} ${row.name}`,
      confirmation: row => {
        if (row.status === 'archived') return { title: 'Restore organization', description: `Restore ${row.name}? Its owners deleted it${row.archived_at ? ` on ${longDate(row.archived_at)}` : ''}, and nothing has been erased yet. It comes back deactivated: its owners are emailed and can reactivate it, and members have no access until they do.`, payload: { status: 'deactivated' } };
        if (row.status !== 'suspended') return { title: 'Suspend organization', description: `Suspend ${row.name}? Suspension removes access to this organization's workspace${row.status === 'deactivated' ? ', including for its owners, who deactivated it and can no longer reactivate it' : ''}. Other organizations remain available.`, payload: { status: 'suspended' } };
        if (row.deactivated_at) return { title: 'Lift suspension', description: `Lift the suspension of ${row.name}? Its owners had deactivated it, so it stays deactivated: owners get their reactivate and export options back, and members still have no access.`, payload: { status: 'active' } };
        return { title: 'Reactivate organization', description: `Reactivate ${row.name}? Members regain access to this organization's workspace. Other organizations remain available.`, payload: { status: 'active' } };
      },
    },
  },
  {
    view: 'users', label: 'Users', permission: 'platform.users.read', key: 'users', id: 'user_id',
    columns: [['email','Email'],['first_name','First name'],['last_name','Last name'],['user_id','Identity ID'],['is_active','Active'],['is_verified','Verified'],['created_at','Created'],['purge_after','Deletes on']],
    filter: { label: 'Search', parameter: 'search', status: true },
    action: {
      permission: 'platform.users.manage', method: 'PATCH',
      // An account its owner deleted can only be restored, until its data is erased.
      available: row => !row.purge_after || restorable(row),
      label: row => `${row.purge_after ? 'Restore' : row.is_active ? 'Suspend' : 'Reactivate'} ${row.email}`,
      confirmation: row => {
        if (row.purge_after) return { title: 'Restore account', description: `Restore ${row.email}? Its owner deleted it, and nothing has been erased yet (that happens on ${longDate(row.purge_after)}). They can sign in again and are emailed, and they rejoin the organizations they left where those still exist and have a seat.`, payload: { restore: true } };
        const verb = row.is_active ? 'Suspend' : 'Reactivate';
        return { title: `${verb} identity`, description: `${verb} ${row.email}? Suspension signs out all this identity's devices across every organization.`, payload: { is_active: !row.is_active } };
      },
    },
  },
  {
    view: 'grants', label: 'Role grants', permission: 'platform.grants.read', key: 'grants', id: 'grant_id',
    columns: [['email','Email'],['user_id','Identity ID'],['role_name','Role'],['status','Status'],['granted_by','Granted by'],['created_at','Created']],
    filter: { label: 'Filter by identity ID', parameter: 'user_id' }, createGrant: true,
    action: { permission: 'platform.grants.manage', method: 'DELETE', label: () => 'Revoke role', available: row => row.status === 'active', confirmation: row => ({ title: 'Revoke platform role', description: `Revoke ${row.role_name} from ${row.email || row.user_id}? Platform access changes immediately.` }) },
  },
  { view: 'roles', label: 'Roles', permission: 'platform.grants.read', key: 'roles', id: 'role_id', columns: [] },
  { view: 'audit-log', label: 'Audit log', permission: 'platform.audit.read', key: 'entries', id: 'audit_log_id', columns: [['occurred_at','Time'],['actor_name','Actor'],['action','Action'],['target_type','Target type'],['target_id','Target ID'],['outcome','Outcome'],['changes','Details']], filter: { label: 'Filter by action', parameter: 'action' } },
];
// Someone who may see plans but no customer's billing gets the page under the name of what is on it.
const plansOnly: PageDefinition = { ...pages.find(page => page.view === 'billing')!, label: 'Plans and prices' };
export default function PlatformWorkspace({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const allowed = pages.filter(page => identity.permissions.includes(page.permission)).map(page => page.view === 'billing' && !identity.permissions.includes('platform.billing.read') ? plansOnly : page);
  const initial = new URLSearchParams(window.location.search);
  const [view, setView] = useState<View>(() => (allowed.find(page => page.view === initial.get('view')) || allowed[0])?.view || 'organizations');
  const [page, setPage] = useState(Math.max(1, Number(initial.get('page')) || 1));
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [items, setItems] = useState<Row[]>([]);
  const [pagination, setPagination] = useState({ total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [action, setAction] = useState<(Confirmation & { resource: string; method: 'PATCH' | 'DELETE' }) | null>(null);
  const [grantOpen, setGrantOpen] = useState(false);
  const [reload, setReload] = useState(0), [visit, setVisit] = useState(0);
  const sequence = useRef(0);
  const definition = allowed.find(item => item.view === view);
  const fail = useCallback((cause: unknown) => {
    if (isAuthorizationChange(cause)) onAuthorizationChanged();
    else setError(getErrorMessage(cause));
  }, [onAuthorizationChanged]);
  useEffect(() => {
    const request = ++sequence.current;
    setItems([]); setLoading(true); setError('');
    if (view === "products" || view === 'billing' || view === 'support' || view === 'sales' || view === 'ai' || view === 'payroll' || view === 'holidays' || view === 'roles') {
      // These tabs load their own data; the chosen organization (?organization=) carries across them.
      const params = new URLSearchParams({ view }), current = new URLSearchParams(window.location.search), organization = current.get('organization'), application = current.get('application');
      if (organization && view !== 'sales' && view !== 'ai' && view !== 'payroll' && view !== 'holidays' && view !== 'roles') params.set('organization', organization);
      if (application && view === 'payroll') params.set('application', application);
      window.history.replaceState({}, '', `${window.location.pathname}?${params}`);
      setLoading(false); return;
    }
    if (!definition) { setLoading(false); setError('This view is not available for your platform role.'); return; }
    document.title = `${definition.label} | STECHAD internal administration`;
    const params = new URLSearchParams({ view, page: String(page) });
    window.history.replaceState({}, '', `${window.location.pathname}?${params}`);
    const filter = definition.filter ? { [definition.filter.parameter]: query, ...(definition.filter.status ? { status } : {}) } : {};
    void api.get(`platform/${view}`, { page, limit: 20, ...filter }).then(response => {
      if (request !== sequence.current) return;
      setItems(response.data[definition.key] || []);
      const next = response.data.pagination || { total: response.data[definition.key]?.length || 0, total_pages: 1 };
      setPagination(next);
      if (page > Math.max(1, next.total_pages || 1)) setPage(Math.max(1, next.total_pages || 1));
    }).catch(cause => { if (request === sequence.current) fail(cause); }).finally(() => { if (request === sequence.current) setLoading(false); });
    return () => { sequence.current += 1; };
  }, [view, page, query, status, reload, definition, fail]);
  const canManage = !!definition?.action && identity.permissions.includes(definition.action.permission);
  const requestAction = (row: Row) => {
    if (!definition?.action || !canManage) return;
    setAction({ ...definition.action.confirmation(row), resource: `/platform/${definition.view}/${row[definition.id]}`, method: definition.action.method });
  };
  const mutate = async (reason: string) => {
    if (!action) return;
    try {
      const result = await api.request(action.resource, { method: action.method, data: { ...action.payload, reason } });
      // A restored account may not get every organization back (deleted, or no seat left).
      const missed = (result?.data as { organizations_not_restored?: string[] } | undefined)?.organizations_not_restored?.length || 0;
      notify.success(`${action.title} completed.${missed ? ` ${missed} organization${missed === 1 ? '' : 's'} could not be rejoined. Ask an owner there to invite the person again.` : ''}`); setReload(count => count + 1);
    } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
  };
  const navigate = (next: View) => {
    // The Payroll tab also leads back to its lists from an open application, which lives in the address.
    const url = new URL(window.location.href); url.searchParams.delete('application'); window.history.replaceState({}, '', url); setVisit(count => count + 1);
    setView(next); setPage(1); setSearch(''); setQuery(''); setStatus('');
  };
  const value = (row: Row, key: string) => {
    const entry = row[key];
    if (key === 'purge_after' && row.purged_at) return `Erased ${longDate(row.purged_at)}`;
    if (entry === undefined || entry === null || entry === '') return '—';
    if (key === 'purge_after') return longDate(entry);
    if (definition?.view === 'organizations' && key === 'status') return ORGANIZATION_STATUS[String(entry)] || String(entry);
    if (typeof entry === 'boolean') return entry ? 'Yes' : 'No';
    if (key.endsWith('_at')) return new Date(String(entry)).toLocaleString();
    if (Array.isArray(entry)) return entry.join(', ');
    if (typeof entry === 'object') return Object.entries(entry).map(([name, detail]) => `${name}: ${String(detail)}`).join('; ');
    return String(entry);
  };
  return <div className="space-y-6"><nav aria-label="Platform administration" className="flex flex-wrap gap-2 border-b pb-4">{allowed.map(item => <a key={item.view} href={`?view=${item.view}`} aria-current={view === item.view ? 'page' : undefined} className={`rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${view === item.view ? 'bg-primary text-white hover:bg-primary/90' : 'text-foreground'}`} onClick={event => { event.preventDefault(); navigate(item.view); }}>{item.label}</a>)}</nav>
    {view === "products" ? <PlatformProducts identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'billing' ? <PlatformBilling identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'support' ? <PlatformSupport identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'sales' ? <PlatformSales identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'ai' ? <PlatformAI identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'payroll' ? <PlatformPayroll key={visit} identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'holidays' ? <PlatformHolidays identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : view === 'roles' ? <PlatformRoles identity={identity} onAuthorizationChanged={onAuthorizationChanged} /> : <Card><CardHeader><h1 tabIndex={-1} className="text-2xl font-semibold">{definition?.label || 'Platform access'}</h1></CardHeader><CardContent className="space-y-4">
      {definition?.view === 'organizations' && <AccountsToWatch onAuthorizationChanged={onAuthorizationChanged} onShow={slug => { setSearch(slug); setQuery(slug); setStatus(''); setPage(1); }} />}
      {definition?.createGrant && canManage && <Button onClick={() => setGrantOpen(true)}>Grant platform role</Button>}
      {!!definition?.filter && <form noValidate className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); setPage(1); }}><div className="min-w-0 flex-1 space-y-2"><Label htmlFor="platform-search">{definition.filter.label}</Label><div className="flex gap-2"><Input id="platform-search" value={search} onChange={event => setSearch(event.target.value)} />{search && <Button type="button" variant="ghost" onClick={() => { setSearch(''); setQuery(''); setPage(1); document.getElementById('platform-search')?.focus(); }}>Clear search</Button>}</div></div>{definition.filter.status && <div className="space-y-2"><Label htmlFor="platform-status">Status</Label><select id="platform-status" className="h-10 rounded-md border px-3 text-sm focus-visible:outline-primary" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>{definition.view === 'organizations' && <><option value="deactivated">Deactivated by owners</option><option value="archived">Deleted by owners</option></>}{definition.view === 'users' && <option value="deleted">Deleted by their owner</option>}</select></div>}<Button>Search</Button></form>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading && <p role="status">Loading {definition?.label.toLowerCase()}…</p>}
      <div className="min-h-40 overflow-x-auto rounded-md border" tabIndex={0} role="region" aria-label={`${definition?.label || 'Platform'} table`}><table aria-label={definition?.label} className="w-full text-left text-sm"><thead className="bg-muted"><tr>{definition?.columns.map(([key, label]) => <th key={key} className="p-3 font-medium" scope="col">{label}</th>)}{canManage && <th scope="col" className="p-3">Actions</th>}</tr></thead><tbody>{items.map((row, index) => <tr key={String(row[definition?.id || ''] || index)} className="border-t">{definition?.columns.map(([key]) => <td key={key} className="max-w-sm whitespace-normal break-words p-3 align-top">{value(row,key)}</td>)}{canManage && <td className="p-3 align-top">{(!definition.action.available || definition.action.available(row)) && <Button variant="outline" onClick={() => requestAction(row)}>{definition.action.label(row)}</Button>}</td>}</tr>)}</tbody></table>{!loading && !error && items.length === 0 && <p className="p-6 text-sm">{query || status ? 'No matching results. Clear filters to try again.' : 'No records to display.'}</p>}</div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{pagination.total} {pagination.total === 1 ? 'record' : 'records'} · Page {page} of {Math.max(1,pagination.total_pages || 1)}</p><div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={loading} onClick={() => setReload(count => count+1)}>Refresh</Button>{!!definition?.filter && <><Button variant="outline" disabled={loading || page <= 1} onClick={() => setPage(page-1)}>Previous page</Button><Button variant="outline" disabled={loading || page >= (pagination.total_pages || 1)} onClick={() => setPage(page+1)}>Next page</Button></>}</div></div>
    </CardContent></Card>}
    {grantOpen && <GrantDialog onClose={() => setGrantOpen(false)} onGranted={() => { setReload(count => count+1); notify.success('Platform role granted.'); }} onAuthorizationChanged={onAuthorizationChanged} />}
    {action && <ReasonDialog title={action.title} description={action.description} action={action.title} onConfirm={mutate} onClose={() => setAction(null)} />}
  </div>;
}
