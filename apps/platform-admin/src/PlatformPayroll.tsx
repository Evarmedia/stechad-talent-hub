import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyRound, TriangleAlert } from 'lucide-react';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Card, CardContent } from '@stechad/ui/card';
import { Checkbox } from '@stechad/ui/checkbox';
import { Label } from '@stechad/ui/label';
import { Switch } from '@stechad/ui/switch';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import api from '@stechad/platform-client/apiService';
import { date } from '@stechad/platform-client/contracts/billing';
import { getErrorMessage } from '@stechad/platform-client/errors';
import { notify } from '@stechad/ui/sonner';
import { isAuthorizationChange } from './authorizationChange';
import PayrollApplication from './PayrollApplication';
import PayrollApplications, { type ApplicationStatus } from './PayrollApplications';
import type { ListState } from './PayrollList';
import PayrollWallets, { type WalletStatus } from './PayrollWallets';
import type { PlatformIdentity } from './PlatformApp';

export type PayrollView = { enabled: boolean; updated_at: string | null; updated_by: string | null; provider: { configured: boolean; environment: 'live' | 'sandbox' } };

// The application being read lives in ?application=<id>, which the email about a new application links to.
const PARAM = 'application';
// The master switch for HR Payroll, the wallet applications and the wallets. platform.payroll.read sees them; platform.payroll.manage can change them.
export default function PlatformPayroll({ identity, onAuthorizationChanged }: { identity: PlatformIdentity; onAuthorizationChanged: () => void }) {
  const canManage = identity.permissions.includes('platform.payroll.manage');
  const [data, setData] = useState<PayrollView | null>(null), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const [confirming, setConfirming] = useState(false), [checked, setChecked] = useState(false), [unchecked, setUnchecked] = useState(false);
  const [application, setApplication] = useState(() => new URLSearchParams(window.location.search).get(PARAM) || '');
  // Kept here, so coming back from an application finds the same filter and page.
  const [applications, setApplications] = useState<ListState<ApplicationStatus>>({ status: 'submitted', page: 1 }), [wallets, setWallets] = useState<ListState<WalletStatus | ''>>({ status: '', page: 1 });
  const sequence = useRef(0), returning = useRef(false);
  const show = (id: string) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set(PARAM, id); else url.searchParams.delete(PARAM);
    window.history.replaceState({}, '', url); returning.current = !id; setApplication(id);
  };
  useEffect(() => { if (!application && returning.current) document.getElementById('payroll-applications')?.focus(); }, [application]);
  useEffect(() => {
    const request = ++sequence.current; setError('');
    document.title = 'Payroll | STECHAD internal administration';
    void api.get('platform/payroll').then(response => { if (request === sequence.current) setData(response.data); })
      .catch(cause => { if (request !== sequence.current) return; if (isAuthorizationChange(cause)) onAuthorizationChanged(); else setError(getErrorMessage(cause)); });
    return () => { sequence.current = request + 1; };
    // Read again on opening an application and on coming back: whether payroll is on decides if it can be approved.
  }, [reload, application, onAuthorizationChanged]);
  const live = data?.provider.environment === 'live', configured = data?.provider.configured, turningOn = !data?.enabled, serious = turningOn && live;
  const close = () => { setConfirming(false); setChecked(false); setUnchecked(false); };
  const fact = (label: string, value: ReactNode, note: ReactNode) => <div className="p-4"><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt><dd className="mt-2"><div className="font-medium">{value}</div><p className="mt-1 text-xs text-muted-foreground">{note}</p></dd></div>;

  if (application) return <PayrollApplication key={application} id={application} canManage={canManage} payroll={data} onBack={() => show('')} onAuthorizationChanged={onAuthorizationChanged} />;
  return <div className="space-y-6"><Card><CardContent className="space-y-6 pt-6">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
      <div className="space-y-1"><div className="flex flex-wrap items-center gap-3"><h1 tabIndex={-1} className="text-2xl font-semibold">Payroll</h1>{data && <Badge variant={data.enabled ? 'default' : 'outline'} className={data.enabled ? 'text-white' : 'border-destructive/40 text-destructive'}>{data.enabled ? 'On for every plan with payroll' : 'Off everywhere'}</Badge>}</div><p className="max-w-2xl text-sm text-muted-foreground">Organizations pay their staff from their own Fairsure wallet. This switch opens or closes payroll for all of them.</p></div>
      {data && <div className="flex items-center gap-3"><Switch id="payroll-enabled" checked={data.enabled} disabled={!canManage} onCheckedChange={() => setConfirming(true)} /><Label htmlFor="payroll-enabled" className="font-semibold">Payroll {data.enabled ? 'on' : 'off'}</Label></div>}
    </header>
    {!data && !error && <p role="status">Loading payroll settings…</p>}
    {error && <div role="alert" className="space-y-3 text-destructive"><p>{error}</p><Button variant="outline" onClick={() => setReload(value => value + 1)}>Retry</Button></div>}
    {data && <>
      {!canManage && <p className="text-sm text-muted-foreground">You can see this page but not change it. That needs the permission to manage payroll.</p>}
      {data.enabled && !configured && <p className="flex items-start gap-2 text-sm text-destructive"><TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />Payroll is on without a Fairsure key, so bank accounts can't be checked and nobody can be paid.</p>}
      <dl className="grid divide-y rounded-lg border md:grid-cols-3 md:divide-x md:divide-y-0">
        {fact('Fairsure', configured ? <Badge variant="outline" className="gap-1 border-emerald-600/40 text-emerald-700"><KeyRound aria-hidden="true" size={12} />Key set</Badge> : <Badge variant="outline" className="gap-1 border-destructive/40 text-destructive"><TriangleAlert aria-hidden="true" size={12} />Key not set</Badge>, 'The wallet key lives in the server environment, not here.')}
        {fact('Environment', live ? 'Live' : 'Sandbox', live ? 'Payments move real money.' : 'Test wallets only. No real money moves.')}
        {fact('Last changed', data.updated_at ? date(data.updated_at) : 'Never', data.updated_at ? `By ${data.updated_by || 'someone whose account is gone'}` : 'Payroll starts off.')}
      </dl>
      <section aria-labelledby="payroll-off" className="space-y-2"><h2 id="payroll-off" className="text-lg font-semibold">While payroll is off</h2><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground"><li>The Payroll pages are hidden in every organization.</li><li>No new wallets, payrolls or approvals.</li><li>Payments already sent still finish.</li><li>Organizations with a wallet can still see it and withdraw.</li><li>Staff can still see their payslips and saved bank details, but not change them.</li></ul></section>
    </>}
    {confirming && data && <ReasonDialog title={serious ? 'Turn on payroll with real money' : turningOn ? 'Turn on payroll' : 'Turn off payroll'}
      description={serious ? 'Fairsure is live here. Every organization whose plan includes payroll can start using it at once, and salaries they approve leave their wallet for good. A payment that has arrived cannot be called back.'
        : turningOn ? 'Every organization whose plan includes payroll can use it at once. Fairsure is in sandbox here, so no real money moves.'
          : 'Payroll disappears from every organization, and new wallets, payrolls and approvals stop. Payments already sent still finish. Nothing is deleted.'}
      action={serious ? 'Turn on with real money' : turningOn ? 'Turn on payroll' : 'Turn off payroll'} onClose={close}
      validate={() => { if (serious && !checked) { setUnchecked(true); document.getElementById('payroll-ready')?.focus(); return false; } return true; }}
      onConfirm={async reason => {
        try { const response = await api.request('platform/payroll', { method: 'PUT', data: { enabled: turningOn, reason } }); setData(response.data); notify.success(response.data.enabled ? 'Payroll is on.' : 'Payroll is off.'); }
        catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
      }}>
      {turningOn && !configured && <p className="flex items-start gap-2 text-sm text-destructive"><TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />Fairsure has no key on this server. Set it first, or bank accounts can't be checked.</p>}
      {serious && <div className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"><p className="font-medium">Before you turn it on</p><ul className="list-disc space-y-1 pl-5"><li>Fairsure has confirmed the wallets, limits and fees in writing.</li><li>A Nigerian payroll accountant has approved the example payslips.</li><li>A lawyer has approved the payroll terms and privacy update.</li><li>The payroll webhook address is set in the Fairsure dashboard.</li><li>A plan with a payroll price is published.</li></ul>
        <div className="flex items-start gap-2 border-t border-destructive/20 pt-3"><Checkbox id="payroll-ready" checked={checked} aria-invalid={unchecked} aria-describedby={unchecked ? 'payroll-ready-error' : undefined} className="mt-0.5" onCheckedChange={value => { setChecked(value === true); setUnchecked(false); }} /><Label htmlFor="payroll-ready" className="leading-5">All of this is done</Label></div>
        {unchecked && <p id="payroll-ready-error" role="alert" className="text-destructive">Confirm that the list is done, or leave payroll off.</p>}</div>}
    </ReasonDialog>}
  </CardContent></Card>
    <PayrollApplications state={applications} onState={setApplications} canManage={canManage} onOpen={show} onAuthorizationChanged={onAuthorizationChanged} />
    <PayrollWallets state={wallets} onState={setWallets} canManage={canManage} onAuthorizationChanged={onAuthorizationChanged} />
  </div>;
}
