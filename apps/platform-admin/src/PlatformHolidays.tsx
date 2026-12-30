import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import HolidayCalendar from '@stechad/ui/HolidayCalendar';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import { Button } from '@stechad/ui/button';
import { Checkbox } from '@stechad/ui/checkbox';
import { Input } from '@stechad/ui/input';
import { Label } from '@stechad/ui/label';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { isAuthorizationChange } from './authorizationChange';
import type { PlatformIdentity } from './PlatformApp';
import { usePlatformData } from './usePlatformData';

type PublicHoliday = { holiday_id: string; name: string; date: string; expected: boolean; organizations: number };
const NONE = {}, blank = { name: '', date: '', expected: false };
const longDate = (date: string) => new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const count = (total: number) => `${total} ${total === 1 ? 'organization' : 'organizations'}`;

// The public holidays every organization gets. A change here reaches each one that has not edited or deleted that day.
export default function PlatformHolidays({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.holidays.manage');
  const { data, loading, error, reload } = usePlatformData<{ today: string; holidays: PublicHoliday[] }>('platform/holidays', NONE, onAuthorizationChanged);
  const [editing, setEditing] = useState<PublicHoliday | 'new' | null>(null), [removing, setRemoving] = useState<PublicHoliday | null>(null);
  const [form, setForm] = useState(blank), [invalid, setInvalid] = useState('');
  useEffect(() => { document.title = 'Public holidays | STECHAD internal administration'; }, []);
  // Confirming is the same form with the box already ticked, so the date is looked at once more.
  const open = (item: PublicHoliday | 'new', confirmed = false) => { setForm(item === 'new' ? blank : { name: item.name, date: item.date, expected: item.expected && !confirmed }); setInvalid(''); setEditing(item); };
  const set = (change: Partial<typeof blank>) => setForm(current => ({ ...current, ...change }));
  const validate = () => { const bad = !form.name.trim() ? 'name' : !form.date ? 'date' : ''; setInvalid(bad); if (bad) document.getElementById(`holiday-${bad}`)?.focus(); return !bad; };
  const send = async (method: 'POST' | 'PATCH' | 'DELETE', id: string | null, body: Partial<typeof blank> | undefined, done: string) => {
    try { await api.request(`/platform/holidays${id ? `/${id}` : ''}`, { method, data: body }); notify.success(done); reload(); }
    catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
  };
  const find = (id: string) => data!.holidays.find(each => each.holiday_id === id)!;

  return <div className="space-y-4">
    <div><h1 tabIndex={-1} className="text-2xl font-semibold">Public holidays</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Every organization gets these days, up to the end of next year. A change here reaches each organization that has not edited or deleted that day. If the government declares an extra day off, such as a Monday, add it.</p>
      {!canManage && <p className="mt-1 text-sm text-muted-foreground">Only a platform super admin can change them.</p>}</div>
    {loading && !data && <p role="status">Loading public holidays…</p>}
    {error && <div role="alert" className="text-sm text-destructive"><p>{error}</p><Button variant="outline" className="mt-2" onClick={reload}>Retry</Button></div>}
    {data && <HolidayCalendar today={data.today} holidays={data.holidays.map(each => ({ id: each.holiday_id, name: each.name, date: each.date, expected: each.expected, note: count(each.organizations) }))}
      action={canManage && <Button onClick={() => open('new')}><Plus className="mr-1.5 h-4 w-4" />Add holiday</Button>}
      rowActions={canManage ? ({ id, name }) => <><Button size="icon" variant="ghost" aria-label={`Edit ${name}`} onClick={() => open(find(id))}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Remove ${name}`} className="text-destructive hover:text-destructive" onClick={() => setRemoving(find(id))}><Trash2 className="h-4 w-4" /></Button></> : undefined}
      expectedAction={canManage ? ({ id, name }) => <Button size="sm" variant="outline" aria-label={`Confirm ${name}`} onClick={() => open(find(id), true)}>Confirm</Button> : undefined} />}
    {editing && <ReasonDialog title={editing === 'new' ? 'Add public holiday' : 'Edit public holiday'} action={editing === 'new' ? 'Add for every organization' : 'Save changes'} variant="default" requireReason={false} validate={validate} onClose={() => setEditing(null)}
      onConfirm={() => editing === 'new' ? send('POST', null, { ...form, name: form.name.trim() }, 'Public holiday added.') : send('PATCH', editing.holiday_id, Object.fromEntries(Object.entries({ ...form, name: form.name.trim() }).filter(([key, value]) => value !== editing[key as keyof typeof form])), 'Public holiday updated.')}
      description={editing === 'new' ? 'It is added to every organization that has no holiday for everyone on that date.' : `This changes it in ${count(editing.organizations)}. Moving it within the next 7 days also notifies everyone there.`}>
      <div className="space-y-4">
        <div className="space-y-2"><Label htmlFor="holiday-name">Name</Label><Input id="holiday-name" maxLength={120} value={form.name} aria-invalid={invalid === 'name'} aria-describedby={invalid === 'name' ? 'holiday-problem' : undefined} onChange={event => set({ name: event.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="holiday-date">Date</Label><Input id="holiday-date" type="date" min="2000-01-01" max="2099-12-31" value={form.date} aria-invalid={invalid === 'date'} aria-describedby={invalid === 'date' ? 'holiday-problem' : undefined} onChange={event => set({ date: event.target.value })} /></div>
        <div className="flex items-center gap-3"><Checkbox id="holiday-confirmed" checked={!form.expected} onCheckedChange={checked => set({ expected: checked !== true })} /><Label htmlFor="holiday-confirmed">The government has confirmed this date</Label></div>
        {invalid && <p id="holiday-problem" role="alert" className="text-sm text-destructive">{invalid === 'name' ? 'Enter a name.' : 'Choose a date.'}</p>}
      </div>
    </ReasonDialog>}
    {removing && <ReasonDialog title={`Remove ${removing.name}?`} description={`${longDate(removing.date)} becomes a normal day in ${count(removing.organizations)}, and arrivals on it are marked again. It will not be filled in again. If it is within the next 7 days, everyone there is notified.`} action="Remove holiday" requireReason={false} onConfirm={() => send('DELETE', removing.holiday_id, undefined, 'Public holiday removed.')} onClose={() => setRemoving(null)} />}
  </div>;
}
