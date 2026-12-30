import { useEffect, useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Checkbox } from '@stechad/ui/checkbox';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { isAuthorizationChange } from './authorizationChange';
import type { PlatformIdentity } from './PlatformApp';
import { toggle, type Page } from './rolePermissions';
import { usePlatformData } from './usePlatformData';

export type PlatformRole = { role_id: string; name: string; permission_keys: string[]; holders: number; locked: boolean; built_in: boolean; updated_at: string };
const NONE = {};
const people = (total: number) => `${total} ${total === 1 ? 'person has' : 'people have'} this role`;

// "Can change" covers a page as soon as one of its choices is more than viewing.
function summary(pages: Page[], keys: string[]) {
  const held = pages.map(({ page, permissions }) => ({ page, keys: permissions.filter(each => keys.includes(each.key)).map(each => each.key) })).filter(each => each.keys.length);
  const changes = held.filter(each => each.keys.some(key => !key.endsWith('.read')));
  return { changes: changes.map(each => each.page), views: held.filter(each => !changes.includes(each)).map(each => each.page) };
}

// What each platform role can see and do. Super admins only; the server checks again.
export default function PlatformRoles({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.grants.manage');
  const { data, loading, error, reload } = usePlatformData<{ roles: PlatformRole[]; pages: Page[] }>('platform/roles', NONE, onAuthorizationChanged);
  const [editing, setEditing] = useState<PlatformRole | 'new' | null>(null), [removing, setRemoving] = useState<PlatformRole | null>(null);
  const [name, setName] = useState(''), [keys, setKeys] = useState<string[]>([]), [invalid, setInvalid] = useState<'' | 'name' | 'permissions'>('');
  useEffect(() => { document.title = 'Roles | STECHAD internal administration'; }, []);
  const pages = data?.pages || [];
  const open = (role: PlatformRole | 'new') => { setName(role === 'new' ? '' : role.name); setKeys(role === 'new' ? [] : role.permission_keys); setInvalid(''); setEditing(role); };
  const validate = () => {
    const bad = name.trim().length < 2 ? 'name' : !keys.length ? 'permissions' : ''; setInvalid(bad);
    if (bad) document.getElementById(bad === 'name' ? 'role-name' : `may-${pages[0]?.permissions[0]?.key}`)?.focus();
    return !bad;
  };
  const send = async (method: 'POST' | 'PUT' | 'DELETE', id: string | null, body: Record<string, unknown>, done: string) => {
    try { await api.request(`/platform/roles${id ? `/${id}` : ''}`, { method, data: body }); notify.success(done); reload(); }
    // Someone else may have changed or deleted it: opening it again must show that.
    catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); else reload(); throw cause; }
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 tabIndex={-1} className="text-2xl font-semibold">Roles</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">What STECHAD staff can see and do here. Give a role to a person on Role grants. A change applies straight away to everyone who has the role.</p></div>
      {canManage && data && <Button onClick={() => open('new')}><Plus className="mr-1.5 h-4 w-4" aria-hidden />New role</Button>}
    </div>
    {loading && !data && <p role="status">Loading roles…</p>}
    {error && <div role="alert" className="text-sm text-destructive"><p>{error}</p><Button variant="outline" className="mt-2" onClick={reload}>Retry</Button></div>}
    {data && <ul className="divide-y rounded-md border bg-white">{data.roles.map(role => {
      const { changes, views } = summary(pages, role.permission_keys);
      return <li key={role.role_id} className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1 basis-64 space-y-1 text-sm">
          <div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-base font-medium">{role.name}</h2>{role.locked && <Badge variant="outline" className="gap-1 font-medium"><Lock className="h-3 w-3" aria-hidden />Always full access</Badge>}</div>
          {role.locked ? <p>Everything, including roles and who has them.</p> : <>
            {changes.length > 0 && <p><span className="font-medium">Can change:</span> {changes.join(', ')}</p>}
            {views.length > 0 && <p><span className="font-medium">Can only view:</span> {views.join(', ')}</p>}</>}
          <p className="text-muted-foreground">{role.holders ? people(role.holders) : 'Nobody has this role'}{canManage && !role.built_in && role.holders > 0 && '. Take it away from them to delete it'}</p>
        </div>
        {canManage && !role.locked && <div className="flex gap-1">
          <Button variant="outline" size="sm" aria-label={`Edit ${role.name}`} onClick={() => open(role)}><Pencil className="mr-1.5 h-4 w-4" aria-hidden />Edit</Button>
          {!role.built_in && !role.holders && <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" aria-label={`Delete ${role.name}`} onClick={() => setRemoving(role)}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden />Delete</Button>}
        </div>}
      </li>;
    })}</ul>}
    {editing && <ReasonDialog title={editing === 'new' ? 'New role' : `Edit ${editing.name}`} action={editing === 'new' ? 'Create role' : 'Save changes'} variant="default" validate={validate} onClose={() => setEditing(null)}
      description={editing === 'new' ? 'Tick only what these people need. Pages without a tick stay hidden.' : editing.holders ? `${people(editing.holders)}. Your changes apply to them straight away.` : 'Nobody has this role yet.'}
      onConfirm={reason => { const body = { name: name.trim(), permission_keys: keys, reason }; return editing === 'new' ? send('POST', null, body, 'Role created.') : send('PUT', editing.role_id, { ...body, updated_at: editing.updated_at }, 'Role saved.'); }}>
      <div className="space-y-2"><Label htmlFor="role-name">Role name</Label><Input id="role-name" maxLength={60} value={name} aria-invalid={invalid === 'name'} aria-describedby={invalid === 'name' ? 'role-problem' : undefined} onChange={event => setName(event.target.value)} />
        {invalid === 'name' && <p id="role-problem" role="alert" className="text-sm text-destructive">Enter a role name of at least 2 characters.</p>}</div>
      <div className="divide-y rounded-md border">{pages.map(({ page, permissions }) => <fieldset key={page} className="p-3"><legend className="float-left mb-2 w-full text-sm font-medium">{page}</legend>
        <div className="clear-both space-y-2.5">{permissions.map(({ key, label, warning }) => <div key={key} className="flex items-start gap-3">
          <Checkbox id={`may-${key}`} className="mt-0.5" checked={keys.includes(key)} aria-describedby={warning ? `risk-${key}` : undefined} onCheckedChange={checked => { setKeys(current => toggle(pages, current, key, checked === true)); setInvalid(''); }} />
          <div className="min-w-0"><Label htmlFor={`may-${key}`} className="font-normal leading-snug">{label}</Label>{warning && <p id={`risk-${key}`} className="mt-0.5 text-xs text-amber-800">{warning}</p>}</div>
        </div>)}</div>
      </fieldset>)}</div>
      {invalid === 'permissions' && <p role="alert" className="text-sm text-destructive">Tick at least one thing this role can do.</p>}
    </ReasonDialog>}
    {removing && <ReasonDialog title={`Delete ${removing.name}?`} action="Delete role" description="Nobody has this role. It can't be brought back, but you can make a new one with the same name." onClose={() => setRemoving(null)} onConfirm={reason => send('DELETE', removing.role_id, { reason }, 'Role deleted.')} />}
  </div>;
}
