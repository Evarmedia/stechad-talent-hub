import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ExternalLink, TriangleAlert } from 'lucide-react';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Card, CardContent } from '@stechad/ui/card';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { date, money } from '@stechad/platform-client/contracts/billing';
import { documentFacts, documentNames, longDate, type DocumentKind, type StoredNumber, type WalletCompany, type WalletDirector, type WalletDocument, type WithdrawalAccount } from '@stechad/platform-client/contracts/payroll';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { isAuthorizationChange } from './authorizationChange';
import { amber, type ApplicationRow } from './PayrollApplications';
import { WalletBadge, type WalletRow } from './PayrollWallets';

type Contact = { name: string; email: string } | null;
export type ApplicationDetail = ApplicationRow & {
  revision: number; company: WalletCompany; director: WalletDirector; withdrawal_account: (WithdrawalAccount & { name_differs: boolean }) | null; documents: WalletDocument[];
  submitted_by: Contact; terms: { version: string | number; accepted_at: string }; paid_plan: boolean; decided_by: Contact; rejection_reason: string | null; problem: string | null; wallet: WalletRow | null;
};
const badges = { submitted: ['Waiting for a decision', amber], approved: ['Approved', 'border-emerald-600/40 text-emerald-700'], rejected: ['Rejected', 'border-destructive/40 text-destructive'] } as const;
const person = (contact: Contact) => contact ? `${contact.name} (${contact.email})` : 'someone whose account is gone';
const ending = ({ last4 }: StoredNumber) => last4 ? `Ends in ${last4}` : 'Not stored';
const Notice = ({ title, children }: { title: string; children: ReactNode }) => <li className="flex items-start gap-2 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm"><TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-amber-700" /><div className="min-w-0 space-y-1 break-words"><p className="font-semibold">{title}</p><div>{children}</div></div></li>;

// One application with everything to compare. A decision carries the revision that was on screen, so nobody decides on details they haven't seen.
export default function PayrollApplication({ id, canManage, payroll, onBack, onAuthorizationChanged }: { id: string; canManage: boolean; payroll: { enabled: boolean; provider: { environment: 'live' | 'sandbox' } } | null; onBack: () => void; onAuthorizationChanged: () => void }) {
  const [data, setData] = useState<ApplicationDetail | null>(null), [error, setError] = useState<{ message: string; gone: boolean } | null>(null), [version, setVersion] = useState(0);
  const [deciding, setDeciding] = useState<{ approve: boolean; revision: number } | null>(null), [working, setWorking] = useState(false);
  const [changed, setChanged] = useState<{ unsent: string } | null>(null), [opening, setOpening] = useState(''), [problem, setProblem] = useState<{ id: string; text: string } | null>(null);
  const sequence = useRef(0), seen = useRef<number | null>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const request = ++sequence.current; setError(null);
    void api.get(`platform/payroll/applications/${encodeURIComponent(id)}`).then(response => {
      if (request !== sequence.current) return;
      const next: ApplicationDetail = response.data;
      // Also when it changed behind an open dialog or a failed decision.
      if (seen.current !== null && next.revision !== seen.current && next.status === 'submitted') setChanged(current => current || { unsent: '' });
      seen.current = next.revision; setData(next);
    }).catch(cause => {
      if (request !== sequence.current) return;
      if (isAuthorizationChange(cause)) onAuthorizationChanged();
      else { const gone = (cause as { status?: number }).status === 404; if (gone) setData(null); setError({ message: getErrorMessage(cause), gone }); }
    });
    return () => { sequence.current = request + 1; };
  }, [id, version, onAuthorizationChanged]);
  const reload = useCallback(() => setVersion(value => value + 1), []);

  const decide = async (approve: boolean, revision: number, reason: string) => {
    setWorking(true);
    try {
      const response = await api.request(`platform/payroll/applications/${encodeURIComponent(id)}/${approve ? 'approve' : 'reject'}`, { method: 'POST', data: approve ? { revision } : { revision, reason } });
      seen.current = response.data.revision; setData(response.data); setChanged(null);
      notify.success(approve ? `Approved. ${response.data.organization.name} has its wallet.` : `Rejected. ${response.data.organization.name} gets your reason.`);
    } catch (cause) {
      if (isAuthorizationChange(cause)) { onAuthorizationChanged(); throw cause; }
      reload(); // the server may have kept Fairsure's answer, or someone else decided
      const { code, status } = cause as { code?: string; status?: number };
      if (code !== 'PAYROLL_CHANGED' && status !== 404) throw cause;
      // Changed or taken back. The dialog closes and the old details go, so the only way on is through the new ones.
      setChanged({ unsent: reason }); setData(null);
    } finally { setWorking(false); }
  };
  const open = async (document: WalletDocument) => {
    setProblem(null);
    // Opened during the click: a tab opened after the answer counts as a pop-up. The link works for a minute and stays out of the page.
    const tab = window.open('', '_blank');
    if (!tab) { setProblem({ id: document.id, text: 'Your browser blocked the new tab. Allow pop-ups for this site, then open it again.' }); return; }
    tab.opener = null; setOpening(document.id);
    try { const response = await api.get(`platform/payroll/applications/${encodeURIComponent(id)}/documents/${encodeURIComponent(document.id)}`); tab.location.href = response.data.url; }
    catch (cause) {
      tab.close(); if (isAuthorizationChange(cause)) { onAuthorizationChanged(); return; }
      setProblem({ id: document.id, text: getErrorMessage(cause) });
      if ((cause as { status?: number }).status === 404) reload(); // replaced or taken back since it was read
    }
    finally { setOpening(''); }
  };

  const facts = (rows: [string, ReactNode][]) => <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words tabular-nums">{value || 'Not given'}</dd></div>)}</dl>;
  const file = (kind: DocumentKind, check: string) => {
    const document = data?.documents.find(item => item.kind === kind), name = documentNames[kind];
    return <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/50 p-3 text-sm"><div className="min-w-0 flex-1 basis-48"><p className="font-medium">{name}</p><p className="text-xs text-muted-foreground">{document ? `${documentFacts(document)}. ${check}` : 'Not there.'}</p>{problem && problem.id === document?.id && <p role="alert" className="mt-1 text-xs text-destructive">{problem.text}</p>}</div>
      {document && canManage && <Button size="sm" variant="outline" aria-disabled={opening === document.id} onClick={() => { if (!opening) void open(document); }}><ExternalLink aria-hidden="true" />{opening === document.id ? 'Opening…' : 'Open'}<span className="sr-only"> {name} in a new tab</span></Button>}</div>;
  };
  const section = (key: string, title: string, children: ReactNode) => <section aria-labelledby={`application-${key}`} className="space-y-4 rounded-lg border p-4"><h2 id={`application-${key}`} className="text-lg font-semibold">{title}</h2>{children}</section>;

  const waiting = data?.status === 'submitted', account = data?.withdrawal_account, name = data?.organization.name, live = payroll?.provider.environment !== 'sandbox';
  // An unfinished approval can always be repeated: it finds the wallet that may already be open.
  const blocked = !data || data.approval_unfinished ? '' : payroll && !payroll.enabled ? 'Payroll is off, so no wallets can be opened. Turn it on first.' : data.organization.status !== 'active' ? 'This organization is not active, so it cannot get a wallet.' : !data.paid_plan ? 'This organization has no paid plan with payroll, so it cannot get a wallet yet.' : '';
  return <Card><CardContent className="space-y-6 pt-6">
    <header className="space-y-3 border-b pb-4">
      <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft aria-hidden="true" />Back to Payroll</Button>
      <div className="flex flex-wrap items-center gap-3"><h1 ref={heading} tabIndex={-1} className="min-w-0 break-words rounded-sm text-2xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4">{data?.legal_name || 'Wallet application'}</h1>{data && <Badge variant="outline" className={badges[data.status][1]}>{badges[data.status][0]}</Badge>}</div>
      {data && <p className="break-words text-sm text-muted-foreground">{data.organization.name} · {data.organization.slug}. Submitted {date(data.submitted_at)} by {person(data.submitted_by)}, who accepted version {data.terms.version} of the payroll terms.</p>}
    </header>
    {changed && <div role="alert" className="space-y-1 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm"><p className="font-semibold">This application changed since you opened it</p><p>Nothing was decided. {data ? 'These are the new details: check them again before you decide.' : error ? '' : 'Loading the new details…'}</p>{changed.unsent && <p className="break-words">Your reason was not sent: “{changed.unsent}”</p>}</div>}
    {error && <div role="alert" className="space-y-3 text-sm text-destructive"><p>{error.gone ? 'This application is not here. The organization may have taken it back to change it, and it returns when they submit it again.' : error.message}</p>{!error.gone && <Button size="sm" variant="outline" onClick={reload}>Try again</Button>}</div>}
    {!data && !error && <p role="status" className="text-sm">Loading the application…</p>}
    {data && <>
      {waiting && (data.approval_unfinished || data.problem || account?.name_differs || blocked) && <ul aria-label="Look at these first" className="space-y-3">
        {data.approval_unfinished && <Notice title="The approval isn't finished">Someone approved this, but Fairsure hasn't confirmed the wallet. Approve it again to finish. It never opens a second wallet.</Notice>}
        {data.problem && <Notice title="Fairsure's last answer was no">{data.problem}</Notice>}
        {account?.name_differs && <Notice title="The bank account is in another name"><p>The bank says <strong className="font-semibold">{account.account_name}</strong>. The legal name is <strong className="font-semibold">{data.legal_name}</strong>. What is left in the wallet can only be sent back to this account, so be sure it belongs to the company.</p></Notice>}
        {blocked && <Notice title="It can't be approved now">{blocked}</Notice>}
      </ul>}
      {!waiting && section('decision', data.status === 'approved' ? 'Approved' : 'Rejected', <>
        <p className="text-sm">{data.decided_at && date(data.decided_at)} by {person(data.decided_by)}.</p>
        {data.rejection_reason && <div className="text-sm"><p className="text-xs text-muted-foreground">Reason sent to the organization</p><p className="whitespace-pre-wrap break-words">{data.rejection_reason}</p></div>}
        {data.wallet && <div className="flex flex-wrap items-center gap-2 text-sm"><span>Wallet: {data.wallet.bank_name} ending {data.wallet.account_last4}</span><WalletBadge status={data.wallet.status} /></div>}
      </>)}
      {!canManage && <p className="text-sm text-muted-foreground">You can read this application, but not open its documents or decide. That needs the permission to manage payroll.</p>}
      {canManage && <p className="text-sm text-muted-foreground">Each document you open is recorded in the audit log with your name.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {section('company', 'Company', <>{facts([['Legal name', data.company.legal_name], ['RC number', data.company.rc_number], ['Tax ID (TIN)', data.company.tin], ['Expected pay a month', data.company.expected_payroll_minor && money(data.company.expected_payroll_minor)], ['Address', data.company.address && <span className="whitespace-pre-line">{data.company.address}</span>]])}
          {file('cac_certificate', 'Check the legal name and RC number.')}{file('proof_of_address', 'Check the address.')}</>)}
        {section('director', 'Director', <>{facts([['Name', `${data.director.first_name || ''} ${data.director.last_name || ''}`.trim()], ['Date of birth', data.director.date_of_birth && longDate(data.director.date_of_birth)], ['Phone', data.director.phone], ['Email', data.director.email], ['BVN', ending(data.director.bvn)], ['NIN', ending(data.director.nin)], ['Agrees to the checks', data.director.consent ? 'Yes' : 'No']])}
          {file('director_id', 'Check the name and date of birth.')}</>)}
        {section('account', 'Company bank account', facts([['Bank', account?.bank_name], ['Account number', account && <span className="font-mono">{account.account_number}</span>], ['Name at the bank', account && <>{account.account_name}{account.name_differs && <span className="block text-xs text-amber-700">Not the legal name</span>}</>]]))}
        {waiting && canManage && section('decide', 'Decide', <>
          <p className="max-w-2xl text-sm text-muted-foreground">Approve when the details match the documents. Otherwise reject it and say what to correct: the organization can change it and submit it again.</p>
          <div className="flex flex-wrap gap-2"><Button disabled={!!blocked} aria-describedby={blocked ? 'approve-blocked' : undefined} onClick={() => setDeciding({ approve: true, revision: data.revision })}>{data.approval_unfinished ? 'Approve again' : 'Approve'}</Button><Button variant="outline" onClick={() => setDeciding({ approve: false, revision: data.revision })}>Reject</Button></div>
          {blocked && <p id="approve-blocked" className="text-sm text-muted-foreground">{blocked}</p>}
        </>)}
      </div>
    </>}
    {deciding && data && (deciding.approve
      ? <ReasonDialog title={data.approval_unfinished ? `Finish opening ${name}'s wallet` : `Open a wallet for ${name}`} action={working ? 'Opening the wallet…' : live ? 'Approve and open the wallet' : 'Approve and open a test wallet'} variant="default" requireReason={false} onClose={() => setDeciding(null)} onConfirm={() => decide(true, deciding.revision, '')}
        description={`${live ? 'This opens a real wallet at Fairsure in this company\'s name, with the director\'s details.' : 'Fairsure is in sandbox here, so this opens a test wallet.'} It can take up to a minute. The BVN and NIN are erased from STECHAD once it is open, and the owners are told.`} />
      : <ReasonDialog title={`Reject ${name}'s application`} action="Reject and send the reason" missing="Say what the organization has to correct." onClose={() => setDeciding(null)} onConfirm={reason => decide(false, deciding.revision, reason)}
        description="The organization sees your reason and gets it by email, so write what to correct in plain words. Leave out BVNs, NINs and account numbers: any number of 10 digits or more is hidden. They can change the application and submit it again." />)}
  </CardContent></Card>;
}
