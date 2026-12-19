import { useEffect, useState } from 'react';
import { Button } from '@stechad/ui/button';
import { notify } from '@stechad/ui/sonner';
import TypedConfirmDialog from '@stechad/ui/TypedConfirmDialog';
import CodeConfirmDialog from '@stechad/ui/CodeConfirmDialog';
import api from '@stechad/platform-client/apiService';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { useAuthContext } from '../hooks/useAuthContext';

type OrganizationRef = { organization_id: string; name: string; slug: string };
type Standing = { phrase: string; purge_days: number; leaving: OrganizationRef[]; blocking: OrganizationRef[]; platform_staff: boolean };
const longDate = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const joinNames = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

// My settings → Danger zone, for everyone. Deleting is refused while the person is the only owner of an
// organization, so the row says which ones and what to do instead of letting them find out in a dialog.
export default function AccountDangerZone() {
  const { user, logout } = useAuthContext();
  const [standing, setStanding] = useState<Standing | null>(null), [loadError, setLoadError] = useState('');
  const [step, setStep] = useState<null | 'phrase' | 'code'>(null);
  const [sent, setSent] = useState<{ confirmation: string; email: string; at: number } | null>(null);
  useEffect(() => {
    let live = true;
    api.get('account/deletion').then((result) => {
      const data = result.data as Partial<Standing> | undefined;
      // Only a complete answer enables the button.
      if (live && data && Array.isArray(data.blocking) && Array.isArray(data.leaving) && data.phrase) setStanding(data as Standing);
    }).catch((cause) => { if (live) setLoadError(getErrorMessage(cause, "Couldn't check whether your account can be deleted.")); });
    return () => { live = false; };
  }, []);
  const blocked = !standing || standing.blocking.length > 0 || standing.platform_staff;
  const requestCode = async (confirmation: string) => {
    const result = await api.post('account/deletion-code', { confirmation });
    setSent({ confirmation, email: (result.data as { email: string }).email, at: Date.now() });
  };
  const remove = async (code: string) => {
    if (!sent) return;
    const result = await api.post('account/delete', { confirmation: sent.confirmation, code });
    const purgeAfter = (result.data as { account: { purge_after: string } }).account.purge_after;
    notify.success(`Your account is deleted. Your data will be erased on ${longDate(purgeAfter)}; until then STECHAD support can restore it.`);
    // The server has already ended every session; this clears this browser.
    await logout();
  };
  const leaving = standing?.leaving.map((org) => org.name) || [];
  return <section className="workspace-section rounded-lg border border-destructive/40 p-4 md:p-6" aria-labelledby="account-danger-title">
    <h2 id="account-danger-title" className="text-destructive">Danger zone</h2>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-prose">
        <p className="font-semibold">Delete account</p>
        <p id="delete-account-note" className="mt-1 text-sm text-text-muted">
          You're signed out everywhere and leave every organization at once. Your data is erased after {standing?.purge_days ?? 30} days.
          {standing?.blocking.length ? <span className="mt-2 block font-medium text-foreground">You're the only owner of {joinNames(standing.blocking.map((org) => org.name))}. Make someone else an owner, or delete the organization, first.</span> : null}
          {standing?.platform_staff ? <span className="mt-2 block font-medium text-foreground">You have a platform role. Ask a platform super admin to revoke it first.</span> : null}
        </p>
        {!standing && !loadError && <p role="status" className="mt-2 text-sm text-text-muted">Checking whether your account can be deleted…</p>}
        {loadError && <p role="alert" className="mt-2 text-sm text-destructive">{loadError}</p>}
      </div>
      <Button type="button" variant="outline" disabled={blocked} aria-describedby="delete-account-note" className="border-destructive/60 text-destructive hover:bg-destructive/5" onClick={() => setStep('phrase')}>Delete account</Button>
    </div>
    {step === 'phrase' && standing && <TypedConfirmDialog
      title="Delete your account?"
      description={`Your STECHAD account (${user?.email || 'this account'}) will be deleted. We'll email you a code to confirm.`}
      consequences={[
        leaving.length ? `You're signed out everywhere and leave ${joinNames(leaving)} at once.` : "You're signed out everywhere at once.",
        `Your profile, CVs, chats and notifications are erased after ${standing.purge_days} days. Employers keep their records of your work, shown as "Deleted user".`,
        'Until then, only STECHAD support can restore your account. Download your data first if you want a copy.',
      ]}
      phrase={standing.phrase}
      action="Email me a code" busyAction="Sending code…"
      onConfirm={async (typed) => { await requestCode(typed); setStep('code'); }}
      onClose={() => setStep((current) => (current === 'phrase' ? null : current))} />}
    {step === 'code' && sent && <CodeConfirmDialog
      title="Delete your account"
      description={`We emailed a six-digit code to ${sent.email}. Enter it to delete your account.`}
      action="Delete account" busyAction="Deleting…" sentAt={sent.at}
      onConfirm={remove}
      onResend={() => requestCode(sent.confirmation)}
      onClose={() => setStep(null)} />}
  </section>;
}
