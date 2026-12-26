import { useState } from 'react';
import BankAccountFields, { type FoundAccount } from '@stechad/ui/BankAccountFields';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import ReasonDialog from '@stechad/ui/ReasonDialog';
import { notify } from '@stechad/ui/sonner';
import api from '@stechad/platform-client/apiService';
import { date } from '@stechad/platform-client/contracts/billing';
import { isAuthorizationChange } from './authorizationChange';
import type { OrganizationOption } from './organizations';
import { amber } from './PayrollApplications';
import PayrollList, { PAGE_SIZE, type ListState } from './PayrollList';
import { usePlatformData } from './usePlatformData';

export type WalletStatus = 'creating' | 'active' | 'frozen' | 'closed';
export type WalletRow = {
  organization: OrganizationOption; status: WalletStatus; external_ref: string; bank_name: string | null; account_last4: string | null; tier: string | null; restricted: boolean;
  opened_at: string | null; frozen_at: string | null; freeze_reason: string | null; bank_side_pending: boolean;
  legal_name: string | null; withdrawal_account: { bank_name: string; account_number: string; account_name: string; name_differs: boolean } | null;
};
const statuses = [['', 'All'], ['active', 'Open'], ['frozen', 'Frozen'], ['creating', 'Being opened'], ['closed', 'Closed']] as const;
const badge: Record<WalletStatus, string> = { active: 'border-emerald-600/40 text-emerald-700', frozen: 'border-destructive/40 text-destructive', creating: amber, closed: 'text-muted-foreground' };
export const WalletBadge = ({ status }: { status: WalletStatus }) => <Badge variant="outline" className={badge[status]}>{statuses.find(([key]) => key === status)?.[1] || status}</Badge>;
type Action = 'freeze' | 'unfreeze';

// The only account an organization can withdraw to. It never changes it itself, so STECHAD does after checking who asked.
function AccountDialog({ row, onChange, onRefused, onClose }: { row: WalletRow; onRefused: (cause: unknown) => void; onChange: (account: FoundAccount, reason: string) => Promise<void>; onClose: () => void }) {
  const [found, setFound] = useState<FoundAccount | null>(null), [missing, setMissing] = useState(false), { withdrawal_account: now, organization, legal_name } = row;
  return <ReasonDialog title={`Change the company bank account of ${organization.name}`} action="Change bank account" variant="default" onClose={onClose} onConfirm={reason => onChange(found!, reason)}
    validate={() => { setMissing(!found); return Boolean(found); }} description="Money withdrawn from the wallet goes to this account and nowhere else. The owners are told that it changed. The reason stays with STECHAD.">
    <dl className="space-y-1 text-sm"><div><dt className="inline text-muted-foreground">Now: </dt><dd className="inline break-words">{now ? `${now.bank_name} ${now.account_number}, ${now.account_name}` : 'None'}</dd></div><div><dt className="inline text-muted-foreground">Legal name: </dt><dd className="inline break-words">{legal_name || 'Not known'}</dd></div></dl>
    <BankAccountFields path="platform/payroll" about={{ organization_id: organization.organization_id }} onRefused={onRefused} onFound={account => { setFound(account); setMissing(false); }} />
    {found?.name_differs && <p role="alert" className="rounded-lg border border-amber-600/40 bg-amber-50 p-3 text-sm">This name isn't the legal name, {legal_name}. Only go on if you are sure that the account belongs to the company.</p>}
    {missing && <p role="alert" className="text-sm text-destructive">Fill in the bank and account number, and wait for the account name.</p>}
  </ReasonDialog>;
}

// Every organization's wallet, from what STECHAD stored. Freezing is for people who can manage payroll.
export default function PayrollWallets({ state, onState, canManage, onAuthorizationChanged }: { state: ListState<WalletStatus | ''>; onState: (next: ListState<WalletStatus | ''>) => void; canManage: boolean; onAuthorizationChanged: () => void }) {
  const remote = usePlatformData<{ wallets: WalletRow[]; total: number }>('platform/payroll/wallets', { ...(state.status ? { status: state.status } : {}), page: state.page, size: PAGE_SIZE }, onAuthorizationChanged), { data, reload } = remote;
  const [asking, setAsking] = useState<{ row: WalletRow; action: Action } | null>(null), [moving, setMoving] = useState<WalletRow | null>(null), [note, setNote] = useState<{ id: string; text: string } | null>(null);
  // Rows as the last change returned them, until the list has loaded again.
  const [saved, setSaved] = useState<{ data: unknown; row: WalletRow } | null>(null);
  const change = async (row: WalletRow, action: Action, reason: string) => {
    const id = row.organization.organization_id; setNote(null);
    try {
      const { data: next } = await api.request(`platform/payroll/wallets/${id}/${action}`, { method: 'POST', data: { reason } }) as { data: WalletRow };
      setSaved({ data, row: next });
      const unfinished = next.bank_side_pending ? "Frozen here, but Fairsure hasn't confirmed yet. Try again in a few minutes."
        : action === 'unfreeze' && next.restricted ? "Fairsure still stops payments from this wallet. It may hold more than Fairsure's limit." : '';
      // Also as a toast: the filter can take the wallet, and the note on it, off the list.
      if (unfinished) { setNote({ id, text: unfinished }); notify.info(`${row.organization.name}: ${unfinished}`); }
      else notify.success(action === 'unfreeze' ? `${row.organization.name}'s wallet is open for payments again.` : `${row.organization.name}'s wallet is frozen, here and at Fairsure.`);
    } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
    finally { reload(); }
  };
  const changeAccount = async (row: WalletRow, { bank_code, account_number }: FoundAccount, reason: string) => {
    try {
      const { data: next } = await api.request(`platform/payroll/wallets/${row.organization.organization_id}/withdrawal-account`, { method: 'PUT', data: { bank_code, account_number, reason } }) as { data: WalletRow };
      setSaved({ data, row: next }); notify.success(`${row.organization.name}'s company bank account is changed.`);
    } catch (cause) { if (isAuthorizationChange(cause)) onAuthorizationChanged(); throw cause; }
    finally { reload(); }
  };
  const freezing = asking?.action === 'freeze';
  return <PayrollList id="payroll-wallets" title="Wallets" intro="Freeze a wallet to stop payments from it, for example while you look into fraud. Money sent to it still arrives." statuses={statuses} state={state} onState={onState} remote={remote} total={data?.total || 0} empty={state.status ? 'No wallets here.' : 'No organization has a wallet yet.'}>
    {data?.wallets.map(stored => {
      const row = saved?.data === data && saved.row.organization.organization_id === stored.organization.organization_id ? saved.row : stored, id = row.organization.organization_id, name = <span className="sr-only"> {row.organization.name}'s wallet</span>;
      return <li key={id} className="space-y-3 p-4 text-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_6rem] md:items-center md:gap-4">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="break-words font-medium">{row.organization.name}</p><WalletBadge status={row.status} /></div><p className="break-words text-xs text-muted-foreground">{row.organization.slug}{row.organization.status !== 'active' && ', organization not active'}</p></div>
          <p className="min-w-0 break-words"><span className="block text-xs text-muted-foreground">Account</span>{row.account_last4 ? <>{row.bank_name} <span className="whitespace-nowrap tabular-nums">ending {row.account_last4}</span></> : 'None yet'}</p>
          <p><span className="block text-xs text-muted-foreground">Opened</span>{row.opened_at ? date(row.opened_at) : 'Not yet'}</p>
          {canManage && (row.status === 'active' || row.status === 'frozen') && <Button size="sm" variant="outline" className="justify-self-start md:justify-self-end" onClick={() => setAsking({ row, action: row.status === 'active' ? 'freeze' : 'unfreeze' })}>{row.status === 'active' ? 'Freeze' : 'Unfreeze'}{name}</Button>}
        </div>
        <p className="break-all text-xs text-muted-foreground">Fairsure reference <span className="font-mono">{row.external_ref}</span></p>
        {(row.status === 'active' || row.status === 'frozen') && <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 break-words"><span className="block text-xs text-muted-foreground">Company bank account, for withdrawals</span>{row.withdrawal_account ? <>{row.withdrawal_account.bank_name} <span className="tabular-nums">{row.withdrawal_account.account_number}</span>, {row.withdrawal_account.account_name}{row.withdrawal_account.name_differs && <span className="block text-amber-800">Not the legal name, {row.legal_name}.</span>}</> : 'None'}</p>
          {canManage && <Button size="sm" variant="outline" onClick={() => setMoving(row)}>Change bank account<span className="sr-only"> of {row.organization.name}</span></Button>}</div>}
        {row.status === 'frozen' && <p className="break-words"><span className="text-muted-foreground">Frozen{row.frozen_at && ` on ${date(row.frozen_at)}`}.</span> {row.freeze_reason && <>Reason: {row.freeze_reason}</>}</p>}
        {row.status === 'creating' && <p className="text-muted-foreground">Its approval isn't finished. Open the application above and approve it again.</p>}
        {row.bank_side_pending && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-600/40 bg-amber-50 p-3"><p className="min-w-0 flex-1 basis-60"><span className="font-semibold">Bank side still to do.</span> STECHAD pays nothing from this wallet, but Fairsure hasn't confirmed that it holds it too.</p>{canManage && <Button size="sm" variant="outline" onClick={() => setAsking({ row, action: 'freeze' })}>Ask Fairsure again<span className="sr-only"> to freeze {row.organization.name}'s wallet</span></Button>}</div>}
        {/* A freeze can reach Fairsure after the wallet was unfrozen here. Unfreezing again opens its side. */}
        {row.status === 'active' && row.restricted && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-600/40 bg-amber-50 p-3"><p className="min-w-0 flex-1 basis-60"><span className="font-semibold">Fairsure stops payments from this wallet.</span> It holds more than Fairsure's limit, or Fairsure still has it frozen.</p>{canManage && <Button size="sm" variant="outline" onClick={() => setAsking({ row, action: 'unfreeze' })}>Unfreeze at Fairsure<span className="sr-only">: {row.organization.name}'s wallet</span></Button>}</div>}
        <p role="status" className="text-amber-800 empty:hidden">{note?.id === id ? note.text : ''}</p>
      </li>;
    })}
    {moving && <AccountDialog row={moving} onChange={(account, reason) => changeAccount(moving, account, reason)} onRefused={cause => { if (isAuthorizationChange(cause)) onAuthorizationChanged(); }} onClose={() => setMoving(null)} />}
    {asking && <ReasonDialog title={`${freezing ? 'Freeze' : 'Unfreeze'} ${asking.row.organization.name}'s wallet`} action={freezing ? 'Freeze wallet' : 'Unfreeze wallet'} variant={freezing ? 'destructive' : 'default'} onClose={() => setAsking(null)} onConfirm={reason => change(asking.row, asking.action, reason)}
      description={freezing ? "Nothing more is paid from this wallet, and Fairsure is asked to hold it. Money sent to it still arrives. The owners are told that it is frozen, but not why: the reason stays with STECHAD."
        : 'Fairsure is asked to open the wallet, then payments from it can start again. If it was frozen here, the owners are told that it is open. The reason stays with STECHAD.'} />}
  </PayrollList>;
}
