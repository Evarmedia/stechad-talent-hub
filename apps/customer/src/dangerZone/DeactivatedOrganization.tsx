import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@stechad/ui/button';
import { notify } from '@stechad/ui/sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@stechad/ui/alert-dialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import DataExport from '../components/DataExport';

export type DeactivatedOrg = { organization_id: string; name: string; slug: string; deactivated_at?: string | null };
type Reactivated = { plan: 'continues' | 'moved_to_free' | 'payment_required' };
const PLAN_NOTICE: Record<Reactivated['plan'], string> = {
  continues: 'Your plan continues as before.',
  moved_to_free: 'Your paid period had ended, so HR moved to HR Free.',
  payment_required: 'Your paid period has ended. Pay for your plan in Billing to give members access again.',
};

// What an owner sees while the organization is deactivated: reactivate it, export its data, or
// switch to another organization. Members never reach this page; the organization is hidden from them.
export default function DeactivatedOrganization({ organization, others, onSelect, onSignOut }: { organization: DeactivatedOrg; others: { organization_id: string; name: string }[]; onSelect: (id: string | null) => Promise<unknown>; onSignOut: () => void }) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { document.title = `${organization.name} is deactivated | STECHAD`; }, [organization.name]);
  const since = organization.deactivated_at ? new Date(organization.deactivated_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const reactivate = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const result = await api.post(`organizations/${encodeURIComponent(organization.organization_id)}/reactivate`, {});
      const plan = (result.data as Reactivated).plan;
      // Reload the session first, so a failure is shown in the open dialog. The server has already
      // reactivated it by then, so the message says to refresh.
      try { await onSelect(organization.organization_id); }
      catch { setError(`${organization.name} is active again, but the page couldn't refresh. Reload the page.`); return; }
      setConfirming(false);
      notify.success(`${organization.name} is active again.${PLAN_NOTICE[plan] ? ` ${PLAN_NOTICE[plan]}` : ''}`);
      navigate(plan === 'payment_required' ? '/organization/billing' : '/organization/settings');
    } catch (cause) { setError(getErrorMessage(cause, 'Could not reactivate the organization. Try again.')); }
    finally { setBusy(false); }
  };
  return <main id="workspace-main" tabIndex={-1} className="flex min-h-screen items-start justify-center bg-muted p-4 md:items-center">
    <section className="w-full max-w-2xl space-y-6 rounded-xl border border-border bg-background p-6 shadow-smooth" aria-labelledby="deactivated-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Deactivated{since ? ` on ${since}` : ''}</p>
        <h1 id="deactivated-title" className="mt-1 text-xl font-semibold">{organization.name} is deactivated</h1>
        <p className="mt-2 text-sm text-text-muted">Nothing has been deleted. Members can't open it, its talent page is offline and invitations don't work until an owner reactivates it. Only owners see this page.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => { setError(''); setConfirming(true); }}>Reactivate {organization.name}</Button>
      </div>
      <div className="space-y-2 border-t border-border pt-5"><h2 className="font-semibold">Export organization data</h2><DataExport path={`organizations/${encodeURIComponent(organization.organization_id)}/exports`} scope="organization" /></div>
      {others.length > 0 && <div className="space-y-2 border-t border-border pt-5"><h2 className="font-semibold">Your other organizations</h2><div className="flex flex-col gap-2">{others.map((org) => <Button key={org.organization_id} variant="outline" className="h-auto min-h-11 justify-start whitespace-normal text-left" onClick={() => void onSelect(org.organization_id)}>{org.name}</Button>)}</div></div>}
      <div className="flex flex-wrap gap-2 border-t border-border pt-5"><Button variant="ghost" onClick={() => navigate('/settings')}>My settings</Button><Button variant="ghost" onClick={onSignOut}>Sign out</Button></div>
    </section>
    <AlertDialog open={confirming} onOpenChange={(open) => { if (!busy) setConfirming(open); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reactivate {organization.name}?</AlertDialogTitle>
          <AlertDialogDescription>Members get access again and are emailed, and the talent page and join code work again. If your paid period is still running, the plan continues. If it has ended, HR moves to HR Free when your team fits; otherwise you'll be asked to pay before members can use HR.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void reactivate(); }}>{busy ? 'Reactivating…' : 'Reactivate organization'}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}
