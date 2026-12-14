import { Fragment, useState } from 'react';
import { Badge } from '@stechad/ui/badge';
import { Button } from '@stechad/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@stechad/ui/table';
import { ChevronDown } from 'lucide-react';
import { type Plan, money } from '@stechad/platform-client/contracts/billing';
import { planFamilies } from './planFamilies';

// Available is the normal state, so only the exception is badged.
const RetiredBadge = ({ plan }: { plan: Plan }) => plan.available ? null : <Badge variant="outline" className="border-border bg-muted font-medium text-muted-foreground">Retired</Badge>;
const seats = (plan: Plan) => <><span className="tabular-nums">{plan.included_seats} included</span><span className="block text-xs text-muted-foreground">{plan.max_seats === null ? 'No limit' : `Up to ${plan.max_seats}`}</span></>;
const terms = (plan: Plan) => <span className="tabular-nums">{plan.trial_days} d trial<span className="block text-xs text-muted-foreground">{plan.grace_days} d grace</span></span>;

// One row per plan, showing its current version; older versions fold away under it,
// so publishing versions never grows the page by a card each.
// A version nothing has used yet can still be corrected or deleted; a used one only renamed or retired.
type Props = { plans: Plan[]; canManage: boolean; onNewVersion: (plan: Plan) => void; onAvailability: (plan: Plan) => void; onEdit: (plan: Plan) => void; onDelete: (plan: Plan) => void; onMove: (plan: Plan) => void; onCancelMove: (plan: Plan) => void };
export default function PlanCatalog({ plans, canManage, onNewVersion, onAvailability, onEdit, onDelete, onMove, onCancelMove }: Props) {
  const [open, setOpen] = useState<string[]>([]), [showRetired, setShowRetired] = useState(false);
  const all = planFamilies(plans), retired = all.filter((family) => !family.available).length;
  const shown = showRetired ? all : all.filter((family) => family.available);
  const toggle = (key: string) => setOpen((keys) => keys.includes(key) ? keys.filter((value) => value !== key) : [...keys, key]);
  const editable = (plan: Plan) => canManage && plan.visibility === 'public';
  return <section className="space-y-3" aria-labelledby="plan-catalog">
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div><h2 id="plan-catalog" className="text-xl font-semibold">Plans</h2><p className="text-sm text-muted-foreground">{all.length} {all.length === 1 ? 'plan' : 'plans'} · {plans.length} {plans.length === 1 ? 'version' : 'versions'}. Each row shows the newest available version.</p></div>
      {retired > 0 && <Button variant="ghost" size="sm" aria-pressed={showRetired} onClick={() => setShowRetired((value) => !value)}>{showRetired ? 'Hide retired plans' : `Show retired plans (${retired})`}</Button>}
    </div>
    {shown.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{all.length ? 'Every plan is retired.' : 'No plans yet.'}</p> :
    <div className="rounded-md border">
      <Table>
        <TableHeader><TableRow><TableHead>Plan</TableHead><TableHead className="text-right">Per month</TableHead><TableHead>Seats</TableHead><TableHead className="text-right">Extra seat</TableHead><TableHead>Terms</TableHead><TableHead>Version</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
        <TableBody>{shown.map(({ key, current, versions }) => {
          const expanded = open.includes(key), historyId = `plan-history-${key.replace(/[^a-z0-9_-]/gi, '-')}`;
          return <Fragment key={key}>
            <TableRow className={expanded ? 'border-b-0' : undefined}>
              <TableCell><p className="font-medium">{current.name}</p><p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><code>{current.plan_key}</code>{current.visibility !== 'public' && <Badge variant="outline" className="font-normal">Internal</Badge>}<RetiredBadge plan={current} />{versions.some((plan) => plan.moving_here) && <span>· {versions.reduce((sum, plan) => sum + (plan.moving_here ?? 0), 0)} moving at renewal</span>}</p></TableCell>
              <TableCell className="text-right font-medium tabular-nums">{money(current.base_amount_minor)}</TableCell>
              <TableCell>{seats(current)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(current.seat_amount_minor)}</TableCell>
              <TableCell>{terms(current)}</TableCell>
              <TableCell><Button variant="ghost" size="sm" className="-ml-2 gap-1 font-normal" aria-expanded={expanded} aria-controls={historyId} onClick={() => toggle(key)}>
                <span className="tabular-nums">v{current.version}</span><span className="text-muted-foreground">· {versions.length === 1 ? '1 version' : `${versions.length} versions`}</span><ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} /></Button></TableCell>
              <TableCell className="text-right">{editable(current) && <Button variant="outline" size="sm" aria-label={`New version of ${current.name}`} onClick={() => onNewVersion(current)}>New version</Button>}</TableCell>
            </TableRow>
            {expanded && <TableRow className="bg-muted/30 hover:bg-muted/30"><TableCell colSpan={7} className="pt-0">
              <ol id={historyId} aria-label={`${current.name} versions`} className="divide-y rounded-md border bg-background">
                {versions.map((plan) => <li key={plan.plan_id} className="grid items-center gap-x-4 gap-y-1 px-3 py-2 text-sm sm:grid-cols-[6rem_1fr_auto]">
                  <span className="flex items-center gap-2 font-medium tabular-nums">Version {plan.version}{plan.plan_id === current.plan_id && <span className="sr-only">(current)</span>}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground"><span className="tabular-nums">{money(plan.base_amount_minor)} / month</span><span className="tabular-nums">{plan.included_seats} seats{plan.max_seats === null ? '' : `, up to ${plan.max_seats}`}</span><span className="tabular-nums">{money(plan.seat_amount_minor)} extra seat</span><span className="tabular-nums">{plan.trial_days} d trial · {plan.grace_days} d grace</span>{plan.name !== current.name && <span>Named {plan.name}</span>}<RetiredBadge plan={plan} />{plan.plan_id === current.plan_id && <Badge variant="outline" className="font-normal">Current</Badge>}{plan.in_use === false && <span className="text-xs">Not used yet</span>}{(plan.moving_here ?? 0) > 0 && <span className="text-xs">{plan.moving_here} moving here at renewal</span>}</span>
                  {editable(plan) ? <span className="flex flex-wrap justify-end gap-1">
                    <Button variant="ghost" size="sm" aria-label={`Edit ${plan.name} version ${plan.version}`} onClick={() => onEdit(plan)}>Edit</Button>
                    <Button variant="ghost" size="sm" className={plan.available ? 'text-red-700 hover:bg-red-50 hover:text-red-800' : ''} aria-label={`${plan.available ? 'Retire' : 'Make available'} ${plan.name} version ${plan.version}`} onClick={() => onAvailability(plan)}>{plan.available ? 'Retire' : 'Make available'}</Button>
                    {plan.in_use === false && <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50 hover:text-red-800" aria-label={`Delete ${plan.name} version ${plan.version}`} onClick={() => onDelete(plan)}>Delete</Button>}
                    {plan.plan_id === current.plan_id && plan.available && versions.some((row) => row.version < plan.version) && <Button variant="ghost" size="sm" aria-label={`Move subscribers to ${plan.name} version ${plan.version}`} onClick={() => onMove(plan)}>Move subscribers</Button>}
                    {(plan.moving_here ?? 0) > 0 && <Button variant="ghost" size="sm" aria-label={`Cancel the move to ${plan.name} version ${plan.version}`} onClick={() => onCancelMove(plan)}>Cancel move</Button>}
                  </span> : <span />}
                </li>)}
              </ol>
            </TableCell></TableRow>}
          </Fragment>;
        })}</TableBody>
      </Table>
    </div>}
  </section>;
}
