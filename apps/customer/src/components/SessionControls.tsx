import { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, RefreshCw, Smartphone, Tablet, type LucideIcon } from 'lucide-react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@stechad/ui/card';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@stechad/ui/alert-dialog';
import api from '@stechad/platform-client/apiService';
import { notify } from '@stechad/ui/sonner';
import { getErrorMessage } from '@stechad/platform-client/errors';
type Session = { session_id: string; current: boolean; user_agent?: string; auth_method: string; created_at?: string; last_seen_at?: string; expires_at?: string; revoked_at?: string };

type Selection = Session | 'all' | 'history';

const OTHERS_SHOWN = 5;
const methods: Record<string, string> = { password: 'Password', google: 'Google', legacy_exchange: 'Upgraded sign-in' };

// Plain "Browser on OS" names; the raw user agent stays available as a tooltip.
function describeDevice(agent?: string): { name: string; icon: LucideIcon } {
  if (!agent) return { name: 'Unidentified device', icon: Monitor };
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : '';
  const os = /iPhone/.test(agent) ? 'iPhone' : /iPad/.test(agent) ? 'iPad' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /Mac OS X|Macintosh/.test(agent) ? 'macOS' : /CrOS/.test(agent) ? 'ChromeOS' : /Linux/.test(agent) ? 'Linux' : '';
  const icon = os === 'iPad' || (/Android/.test(agent) && !/Mobile/.test(agent)) ? Tablet : os === 'iPhone' || /Mobile/.test(agent) ? Smartphone : Monitor;
  if (!browser && !os) return { name: agent.length > 60 ? `${agent.slice(0, 57)}…` : agent, icon };
  return { name: [browser || 'Browser', os].filter(Boolean).join(' on '), icon };
}
const day = (value?: string) => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'unknown';
function lastActive(value?: string) {
  if (!value) return 'Activity unknown';
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 2) return 'Active now';
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (minutes < 60) return `Active ${format.format(-minutes, 'minute')}`;
  if (minutes < 1440) return `Active ${format.format(-Math.round(minutes / 60), 'hour')}`;
  return `Active ${format.format(-Math.round(minutes / 1440), 'day')}`;
}
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const inactive = (session: Session) => Boolean(session.revoked_at) || (session.expires_at ? new Date(session.expires_at).getTime() <= Date.now() : false);

export default function SessionControls() {
  const trigger = useRef<HTMLElement | null>(null);
  const refresh = useRef<HTMLButtonElement | null>(null);
  const choose = (selection: Selection) => { trigger.current = document.activeElement as HTMLElement; setSelected(selection); setOpen(true); };
  const [sessions, setSessions] = useState<Session[]>([]);
  const [legacy, setLegacy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Kept apart from open, so the dialog's text does not change while it closes.
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [showAllOthers, setShowAllOthers] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api.get('auth/sessions');
      setSessions(response.data.sessions || []); setLegacy(!response.data.current_session_id);
    } catch (cause) { setError(getErrorMessage(cause)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const revoke = async () => {
    if (!selected || !open || busy) return;
    setBusy(true);
    try {
      if (selected === 'history') {
        await api.deleteCollection('auth/sessions'); setShowInactive(false);
        setSessions(rows => rows.filter(row => !inactive(row))); setOpen(false); notify.success('Session history cleared.');
        return;
      }
      const response = selected === 'all' ? await api.post('auth/logout-all', {}) : await api.delete('auth/sessions', selected.session_id);
      if (selected === 'all' || response.data.current_session) {
        api.clearTokens(); setSessions([]); notify.info('Signed out. Sign in again to continue.');
      } else { await load(); notify.success('Session revoked.'); }
      setOpen(false);
    } catch (cause) { notify.error(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };

  const active = sessions.filter(session => !inactive(session));
  const current = active.filter(session => session.current);
  const others = active.filter(session => !session.current).sort((a, b) => (b.last_seen_at || '').localeCompare(a.last_seen_at || ''));
  const ended = sessions.filter(inactive);
  const shownOthers = showAllOthers ? others : others.slice(0, OTHERS_SHOWN);

  const row = (session: Session) => {
    const { name, icon: Icon } = describeDevice(session.user_agent);
    const ended = inactive(session);
    return <li key={session.session_id} className="flex items-center gap-4 py-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${session.current ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`} aria-hidden="true"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium" title={session.user_agent}>
          <span className={`break-words ${ended ? 'text-muted-foreground' : ''}`}>{name}</span>
          {session.current && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">This device</span>}
        </p>
        <p className="text-sm text-muted-foreground">
          {methods[session.auth_method] || session.auth_method} · <span className="whitespace-nowrap">{session.revoked_at ? `Signed out ${day(session.revoked_at)}` : ended ? `Expired ${day(session.expires_at)}` : lastActive(session.last_seen_at)}</span>
          <span className="hidden sm:inline"> · Signed in {day(session.created_at)}</span>
        </p>
      </div>
      {!ended && <Button size="sm" variant={session.current ? 'outline' : 'ghost'} disabled={busy} className="shrink-0" onClick={() => choose(session)} aria-label={session.current ? 'Sign out this device' : 'Revoke session'}>{session.current ? 'Sign out' : 'Revoke'}</Button>}
    </li>;
  };

  return <Card><CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
    <div className="space-y-1.5">
      <CardTitle>Signed-in sessions</CardTitle>
      <CardDescription>{loading && !sessions.length ? 'Checking where you are signed in…' : `${active.length} active · Revoke a device you no longer use. Other devices stay signed in.`}</CardDescription>
    </div>
    <div className="flex items-center gap-2">
      <Button ref={refresh} size="icon" variant="ghost" aria-label="Refresh sessions" title="Refresh sessions" disabled={loading || busy} onClick={() => void load()}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} /></Button>
      <Button size="sm" variant="outline" disabled={busy || !active.length} onClick={() => choose('all')}>Sign out all devices</Button>
    </div>
  </CardHeader><CardContent className="space-y-4">
    {legacy && <p className="rounded-md bg-muted p-3 text-sm">This older sign-in has no device session. Sign out and sign in again to upgrade it.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading && !sessions.length && <div aria-hidden="true" className="space-y-3">{[0, 1, 2].map(index => <div key={index} className="flex items-center gap-4"><div className="h-10 w-10 animate-pulse rounded-md bg-muted motion-reduce:animate-none" /><div className="flex-1 space-y-2"><div className="h-3 w-1/3 animate-pulse rounded bg-muted motion-reduce:animate-none" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted motion-reduce:animate-none" /></div></div>)}</div>}
    {!loading && !error && sessions.length === 0 && <p className="text-sm text-muted-foreground">No device sessions to display.</p>}
    {active.length > 0 && <ul className="divide-y" aria-label="Active sessions">{[...current, ...shownOthers].map(row)}</ul>}
    {others.length > OTHERS_SHOWN && <Button size="sm" variant="ghost" onClick={() => setShowAllOthers(value => !value)}>{showAllOthers ? 'Show fewer devices' : `Show ${plural(others.length - OTHERS_SHOWN, 'more device')}`}</Button>}
    {ended.length > 0 && <div className="border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" aria-expanded={showInactive} onClick={() => setShowInactive(value => !value)}>{showInactive ? 'Hide signed-out and expired sessions' : `Show ${plural(ended.length, 'signed-out or expired session')}`}</Button>
        {showInactive && <Button size="sm" variant="outline" disabled={busy} onClick={() => choose('history')}>Clear history</Button>}
      </div>
      {showInactive && <ul className="divide-y" aria-label="Signed-out and expired sessions">{ended.map(row)}</ul>}
    </div>}
    <AlertDialog open={open} onOpenChange={next => { if (!next && !busy) setOpen(false); }}><AlertDialogContent onCloseAutoFocus={event => { event.preventDefault(); (trigger.current?.isConnected ? trigger.current : refresh.current)?.focus(); }} className="max-h-[85dvh] overflow-y-auto"><AlertDialogHeader><AlertDialogTitle>{selected === 'all' ? 'Sign out all devices?' : selected === 'history' ? 'Clear session history?' : 'Revoke this session?'}</AlertDialogTitle><AlertDialogDescription>{selected === 'all' ? 'Every device, including this one, will need to sign in again.' : selected === 'history' ? 'This permanently removes all your signed-out and expired sessions, including older ones not listed. Devices that are signed in stay signed in.' : `Revoke ${selected ? describeDevice(selected.user_agent).name : 'this device'}? It will need to sign in again.`}</AlertDialogDescription></AlertDialogHeader>{error && <p role="alert">{error}</p>}<AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={busy} aria-busy={busy} onClick={() => void revoke()}>{selected === 'all' ? 'Sign out all devices' : selected === 'history' ? 'Clear history' : 'Revoke session'}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </CardContent></Card>;
}
