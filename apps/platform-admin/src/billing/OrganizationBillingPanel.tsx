import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Card, CardContent, CardHeader } from '@stechad/ui/card';
import { Progress } from '@stechad/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@stechad/ui/table';
import { type BillingSummary, type Subscription, money, trialLeft } from '@stechad/platform-client/contracts/billing';

// One card per product subscription: the facts on top, each action in its own row with what it does.
type Props = { data: BillingSummary; canProvision: boolean; onLegacy: (enabled: boolean) => void; onStatus: (status: 'active' | 'suspended') => void };
const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const productName = (key: string) => (key === 'hr' ? 'STECHAD HR' : key);
const tones: Record<string, string> = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-800', paid: 'border-emerald-200 bg-emerald-50 text-emerald-800', succeeded: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  trialing: 'border-sky-200 bg-sky-50 text-sky-800', past_due: 'border-amber-200 bg-amber-50 text-amber-900', open: 'border-amber-200 bg-amber-50 text-amber-900',
  suspended: 'border-red-200 bg-red-50 text-red-800', failed: 'border-red-200 bg-red-50 text-red-800',
};
export const StatusBadge = ({ value }: { value: string }) => <Badge variant="outline" className={`whitespace-nowrap font-medium capitalize ${tones[value] || 'text-muted-foreground'}`}>{value.replace(/_/g, ' ')}</Badge>;
const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="space-y-1"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>{children}</div>;

type Action = { key: string; label: string; detail: string; run: () => void; danger?: boolean };
function actions(row: Subscription, { canProvision, onLegacy, onStatus }: Props): Action[] {
  if (!canProvision) return [];
  const list: Action[] = [];
  if (row.product_key === 'hr' && row.plan.plan_key !== 'legacy') list.push({ key: 'legacy', label: 'Put on Preserved legacy HR', detail: 'Unlimited seats at no charge from today. Clears any trial or scheduled change and drops paid time left.', run: () => onLegacy(true) });
  if (row.product_key === 'hr' && row.plan.plan_key === 'legacy' && !row.pending_plan) list.push({ key: 'legacy', label: 'End Preserved legacy HR', detail: 'Moves the organization to the free plan when the current period ends.', run: () => onLegacy(false) });
  const suspended = row.stored_status === 'suspended';
  list.push(suspended
    ? { key: 'status', label: 'Resume subscription', detail: 'People in the organization get access again. Unpaid invoices stay unpaid.', run: () => onStatus('active') }
    : { key: 'status', label: 'Suspend subscription', detail: 'Everyone in the organization loses access to this product until you resume it.', run: () => onStatus('suspended'), danger: true });
  return list;
}

function SubscriptionCard({ row, props }: { row: Subscription; props: Props }) {
  const legacy = row.plan.plan_key === 'legacy', trial = row.status === 'trialing' && row.trial_end ? trialLeft(row.trial_end) : null;
  const rows = actions(row, props), share = row.seat_quantity ? Math.min(100, Math.round((row.seats_used / row.seat_quantity) * 100)) : 0;
  return <Card className="overflow-hidden">
    <CardHeader className="flex-row flex-wrap items-center gap-2 space-y-0 pb-3">
      <h3 className="mr-auto text-base font-semibold">{productName(row.product_key)} <span className="font-normal text-muted-foreground">· {row.plan.name}</span></h3>
      {legacy && <Badge variant="outline" className="border-primary/30 bg-primary/5 font-medium text-primary">Legacy</Badge>}<StatusBadge value={row.status} />
    </CardHeader>
    <CardContent className="grid gap-4 pb-5 sm:grid-cols-3">
      <Fact label="Seats"><p className="font-medium tabular-nums">{row.seat_quantity === null ? `${row.seats_used} used · unlimited` : `${row.seats_used} of ${row.seat_quantity} used`}</p>
        {row.seat_quantity !== null && <Progress value={share} className="h-1.5" aria-label={`${share}% of seats used`} />}</Fact>
      <Fact label={trial ? 'Trial ends' : 'Period ends'}><p className="font-medium">{day(row.trial_end && trial ? row.trial_end : row.period_end)}</p>
        {trial && <p className={`text-sm ${trial.urgent ? 'font-medium text-amber-800' : 'text-muted-foreground'}`}>{trial.label}</p>}</Fact>
      <Fact label="Renewal"><p className="font-medium">{row.auto_renew ? 'Automatic' : 'Manual'}</p>
        {row.pending_plan && <p className="text-sm text-muted-foreground">{legacy ? 'Legacy ends;' : row.plan_move ? 'Plan move to' : 'Moves to'} {row.pending_plan.name}{row.pending_seat_quantity ? ` with ${row.pending_seat_quantity} seats` : ''} on {day(row.pending_effective_at ?? row.period_end)}</p>}</Fact>
    </CardContent>
    {rows.length > 0 && <div className="divide-y border-t bg-muted/30">{rows.map(action => <div key={action.key} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
      <p className="min-w-0 basis-full text-sm text-muted-foreground sm:basis-0 sm:flex-1">{action.detail}</p>
      <Button size="sm" variant="outline" className={action.danger ? 'border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800' : ''} onClick={action.run}>{action.label}</Button>
    </div>)}</div>}
  </Card>;
}

export default function OrganizationBillingPanel(props: Props) {
  const { data } = props;
  return <div className="space-y-6">
    {data.subscriptions.length ? data.subscriptions.map(row => <SubscriptionCard key={row.subscription_id} row={row} props={props} />)
      : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">This organization has no product subscriptions yet.</p>}
    <section className="space-y-2" aria-labelledby="organization-invoices">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 id="organization-invoices" className="font-semibold">Recent invoices</h3><p className="text-sm text-muted-foreground">{data.payments.length} recent payment {data.payments.length === 1 ? 'attempt' : 'attempts'}</p></div>
      {data.invoices.length ? <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead className="hidden sm:table-cell">For</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>{data.invoices.map(row => <TableRow key={row.invoice_id}><TableCell className="whitespace-nowrap">{day(row.period_start)}</TableCell><TableCell className="hidden capitalize sm:table-cell">{row.purpose.replace(/_/g, ' ')} · {row.plan_snapshot?.name || productName(row.product_key)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{money(row.amount_minor, row.currency)}</TableCell><TableCell><StatusBadge value={row.status} /></TableCell></TableRow>)}</TableBody></Table>
        : <p className="text-sm text-muted-foreground">No invoices yet.</p>}
    </section>
  </div>;
}
