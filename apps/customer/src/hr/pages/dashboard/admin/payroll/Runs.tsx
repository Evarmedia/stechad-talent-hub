import { useState } from "react";
import { Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import api from "@stechad/platform-client/apiService";
import { date, money } from "@stechad/platform-client/contracts/billing";
import RecordPagination from "../../../../../components/RecordPagination";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { usePayroll } from "../../../../hooks/usePayroll";
import { monthName, offeredMonth, payMonths } from "../../../../lib/payMonths";
import RunBadge from "./RunBadge";
import type { PayrollRun, RunsPage } from "./types";

// The most the server sends at once: years of months, so the first page also says which months are taken.
const PAGE_SIZE = 100;
const started = (run: PayrollRun) => `Started ${date(run.created_at)}${run.created_by ? ` by ${run.created_by.name}` : ""}`;
const link = "rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function NewPayroll({ taken, onTaken, onClose }: { taken: string[]; onTaken: () => void; onClose: () => void }) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(() => offeredMonth(taken));
  const start = async () => {
    try { const response = await api.post("payroll/runs", { period }); navigate(`/admin/payroll/runs/${response.data.id}`); }
    // Someone else started this month: refresh the list behind the message.
    catch (cause) { if ((cause as { code?: string } | null)?.code === "PAYROLL_RUN_EXISTS") onTaken(); throw cause; }
  };
  return <ReasonDialog title="New payroll" requireReason={false} variant="default" action="Start payroll" onConfirm={start} onClose={onClose}
    description="Everyone included on People and pay who works in this month is added with their current pay. You can check and change it before anyone is paid.">
    <div className="space-y-1.5"><Label htmlFor="payroll-month">Month</Label><select id="payroll-month" className="h-10 w-full px-3 text-sm" value={period} onChange={event => setPeriod(event.target.value)}>
      {payMonths().map(month => <option key={month} value={month} disabled={taken.includes(month)}>{monthName(month)}{taken.includes(month) ? " (already started)" : ""}</option>)}
    </select></div>
  </ReasonDialog>;
}

export default function PayrollRuns() {
  const { data: status } = usePayroll();
  const [page, setPage] = useState(1), [starting, setStarting] = useState(false);
  const list = useRemoteData<RunsPage>("payroll/runs", { page, size: PAGE_SIZE });
  if (!list.data) return <ServerDataState embedded title="Payrolls" error={list.error} onRetry={list.reload} />;
  const { runs, total } = list.data;
  const taken = runs.filter(run => run.status !== "cancelled").map(run => run.period), offered = offeredMonth(taken);
  return <section aria-labelledby="payrolls" aria-busy={list.loading} className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 id="payrolls" className="text-lg font-semibold">Payrolls</h2><p className="mt-1 max-w-prose text-sm text-muted-foreground">One for each month. Start a draft, check it, then submit it for someone else to approve.</p></div>
      {status?.can_prepare && offered && <Button onClick={() => setStarting(true)}><Plus aria-hidden="true" />New payroll</Button>}
    </div>
    {list.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{list.error}</p><Button size="sm" variant="outline" onClick={list.reload}>Try again</Button></div>}
    {!runs.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No payrolls yet. Set what people are paid under <Link className="text-primary underline" to="/admin/payroll/people">People and pay</Link>{status?.can_prepare ? `, then start one for ${monthName(offered)}.` : "."}</p> : <div className={list.loading ? "opacity-60" : ""}>
      <ul aria-label="Payrolls" className="divide-y rounded-lg border md:hidden">{runs.map(run => <li key={run.id} className="relative space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><Link to={`/admin/payroll/runs/${run.id}`} className={`${link} after:absolute after:inset-0`}>{monthName(run.period)}</Link><RunBadge status={run.status} /></div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 text-sm"><div><dt className="text-xs text-muted-foreground">People</dt><dd className="font-medium tabular-nums">{run.totals.people}</dd></div><div><dt className="text-xs text-muted-foreground">Take-home pay</dt><dd className="break-words font-medium tabular-nums">{money(run.totals.net_minor)}</dd></div></dl>
        <p className="text-xs text-muted-foreground">{started(run)}</p>
      </li>)}</ul>
      <div className="hidden rounded-lg border md:block"><Table aria-label="Payrolls"><TableHeader><TableRow><TableHead>Month</TableHead><TableHead>Status</TableHead><TableHead className="text-right">People</TableHead><TableHead className="text-right">Take-home pay</TableHead></TableRow></TableHeader>
        <TableBody>{runs.map(run => <TableRow key={run.id}><TableCell><Link to={`/admin/payroll/runs/${run.id}`} className={link}>{monthName(run.period)}</Link><p className="text-xs text-muted-foreground">{started(run)}</p></TableCell><TableCell><RunBadge status={run.status} /></TableCell><TableCell className="text-right tabular-nums">{run.totals.people}</TableCell><TableCell className="text-right font-medium tabular-nums">{money(run.totals.net_minor)}</TableCell></TableRow>)}</TableBody></Table></div>
    </div>}
    {total > PAGE_SIZE && <RecordPagination page={page} onChange={setPage} pagination={{ currentPage: page, totalPages: Math.ceil(total / PAGE_SIZE), totalItems: total }} />}
    {starting && <NewPayroll taken={taken} onTaken={list.reload} onClose={() => setStarting(false)} />}
  </section>;
}
