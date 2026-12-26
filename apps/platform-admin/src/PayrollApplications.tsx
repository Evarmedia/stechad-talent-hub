import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { date, money } from '@stechad/platform-client/contracts/billing';
import PayrollList, { PAGE_SIZE, type ListState } from './PayrollList';
import { usePlatformData } from './usePlatformData';
import type { OrganizationOption } from './organizations';

export type ApplicationStatus = 'submitted' | 'approved' | 'rejected';
export type ApplicationRow = { id: string; organization: OrganizationOption; status: ApplicationStatus; legal_name: string; expected_payroll_minor: number; submitted_at: string; decided_at: string | null; approval_unfinished: boolean };
export const amber = 'border-amber-600/40 text-amber-700';
const statuses = [['submitted', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected']] as const;
const empty = { submitted: 'Nothing is waiting for a decision.', approved: 'No application has been approved yet.', rejected: 'No application has been rejected.' };

// Applications for a wallet, the ones waiting for a decision first, oldest at the top.
export default function PayrollApplications({ state, onState, canManage, onOpen, onAuthorizationChanged }: { state: ListState<ApplicationStatus>; onState: (next: ListState<ApplicationStatus>) => void; canManage: boolean; onOpen: (id: string) => void; onAuthorizationChanged: () => void }) {
  const remote = usePlatformData<{ applications: ApplicationRow[]; total: number; counts: Record<ApplicationStatus, number> }>('platform/payroll/applications', { ...state, size: PAGE_SIZE }, onAuthorizationChanged), { data } = remote;
  return <PayrollList id="payroll-applications" title="Wallet applications" intro="Compare what each organization wrote with its documents, then approve or reject it. Approving opens its wallet." statuses={statuses} counts={data?.counts} state={state} onState={onState} remote={remote} total={data?.total || 0} empty={empty[state.status]}>
    {data?.applications.map(row => <li key={row.id} className="grid gap-3 p-4 text-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_6rem] md:items-center md:gap-4">
      <div className="min-w-0"><p className="break-words font-medium">{row.legal_name}</p><p className="break-words text-xs text-muted-foreground">{row.organization.name} · {row.organization.slug}</p>{row.approval_unfinished && <Badge variant="outline" className={`mt-2 ${amber}`}>Approval not finished</Badge>}</div>
      <p className="tabular-nums"><span className="block text-xs text-muted-foreground">Expected pay a month</span>{money(row.expected_payroll_minor)}</p>
      <p><span className="block text-xs text-muted-foreground">{row.status === 'submitted' ? 'Submitted' : row.status === 'approved' ? 'Approved' : 'Rejected'}</span>{date(row.decided_at || row.submitted_at)}</p>
      <Button size="sm" variant="outline" className="justify-self-start md:justify-self-end" onClick={() => onOpen(row.id)}>{row.status === 'submitted' && canManage ? 'Review' : 'Open'}<span className="sr-only"> {row.legal_name}</span></Button>
    </li>)}
  </PayrollList>;
}
