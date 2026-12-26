import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@stechad/ui/sheet";
import { notify } from "@stechad/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import api from "@stechad/platform-client/apiService";
import { date, money } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import RecordPagination from "../../../../../components/RecordPagination";
import ServerDataState from "../../../../../components/ServerDataState";
import { useAuthContext } from "../../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { useKeepFresh } from "../../../../hooks/useKeepFresh";
import { usePayroll } from "../../../../hooks/usePayroll";
import { monthName } from "../../../../lib/payMonths";
import Approval from "./Approval";
import type { LastCode } from "./ApprovalPanel";
import Ledger from "./Ledger";
import TakeHomeLedger from "./TakeHomeLedger";
import PayAgain from "./PayAgain";
import PayEditor from "./PayEditor";
import PaymentStatus from "./PaymentStatus";
import PayslipSheet from "./PayslipSheet";
import RunBadge from "./RunBadge";
import RunProblems from "./RunProblems";
import RunProgress from "./RunProgress";
import { amberBox, holdTitle, isPayingOrPaid, people, whoName } from "./runText";
import RunReports from "./RunReports";
import RunTotals from "./RunTotals";
import type { OrganizationPay, PayrollRun, Payslip, PeoplePage, RunPage } from "./types";

const PAGE_SIZE = 25;
// The payroll moved on since this page was read. The page is read again, so what is confirmed next is what the person sees.
const MOVED_ON = ["PAYROLL_CHANGED", "PAYROLL_WRONG_STATUS", "PAYROLL_OUT_OF_DATE", "PAYROLL_HAS_PROBLEMS", "PAYROLL_EMPTY"];
const NOT_FAILED = ["PAYROLL_CHANGED", "PAYROLL_WRONG_STATUS", "PAYROLL_PAYSLIP_NOT_FAILED", "PAYROLL_PAYSLIP_NOT_FOUND"];
const FOLLOW_MS = 5000, HELD_MS = 30000; // how often a payroll that is being paid is read again; one on hold can wait for days
const flags: Record<string, string> = { missing_pay: "Pay missing", missing_last_day: "Last day missing", missing_bank: "Bank details missing", negative_net: "Below zero", over_limit: "Over ₦1,000,000" };
const allPayrolls = <Link to="/admin/payroll/runs" className="inline-flex min-h-9 items-center gap-1 rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft aria-hidden="true" size={16} />All payrolls</Link>;
const byName = (name: string) => ({ search: name.slice(0, 100), size: 100 });

// Shown while one person's details are fetched, or when they can't be.
function WaitingSheet({ title, error, onRetry, onClose }: { title: string; error: string; onRetry: () => void; onClose: () => void }) {
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}><SheetContent className="w-full space-y-4 sm:max-w-xl"><SheetTitle className="break-words pr-8">{title}</SheetTitle>
    <SheetDescription role={error ? "alert" : "status"}>{error || "Loading…"}</SheetDescription>{error && <Button variant="outline" onClick={onRetry}>Try again</Button>}</SheetContent></Sheet>;
}
// The same pay sheet as on People and pay. That list has no address for one person, so they are found by name.
function PaySheet({ userId, name, onSaved, onClose }: { userId: string; name: string; onSaved: () => void; onClose: () => void }) {
  const found = useRemoteData<PeoplePage>("payroll/people", byName(name)), settings = useRemoteData<OrganizationPay>("payroll/settings");
  const person = found.data?.people.find(item => item.user_id === userId);
  if (!person) return <WaitingSheet title={`Pay for ${name}`} error={found.error || (found.data ? `${name} is no longer on People and pay. Refresh this payroll to take them out.` : "")} onRetry={found.reload} onClose={onClose} />;
  return <PayEditor person={person} organization={settings.data} readOnly={false} list={found} onSaved={() => { onSaved(); onClose(); }} onClose={onClose} />;
}

type Layer = { kind: "submit" | "return" | "pull-back" | "cancel" | "again" } | { kind: "pay"; userId: string; name: string } | { kind: "payslip"; id: string; name: string; payslip?: Payslip };
function RunDetails({ id }: { id: string }) {
  const { data: status } = usePayroll(), { user } = useAuthContext();
  const [typed, setTyped] = useState(""), [search, setSearch] = useState(""), [page, setPage] = useState(1);
  const [layer, setLayer] = useState<Layer | null>(null), [saved, setSaved] = useState<PayrollRun | null>(null);
  const [movedOn, setMovedOn] = useState(""), [refreshing, setRefreshing] = useState(false), [failed, setFailed] = useState("");
  const remote = useRemoteData<RunPage>(`payroll/runs/${id}`, { search, page, size: PAGE_SIZE });
  const { data, reload } = remote;
  const wanted = layer?.kind === "payslip" ? layer : null, listed = data?.payslips.find(item => item.id === wanted?.id);
  // Someone in the list of problems may be on another page of the table.
  const elsewhere = useRemoteData<RunPage>(wanted && data && !listed ? `payroll/runs/${id}` : null, byName(wanted?.name || ""));
  // The open payslip is held here, so its sheet and what is typed in it stay while the person moves to another page or drops out of the payroll.
  const found = wanted && (listed || elsewhere.data?.payslips.find(item => item.id === wanted.id));
  // After a draft nothing typed can be lost, and payments move without a new version of the payslip.
  const held = wanted?.payslip;
  if (wanted && found && found !== held && (!held || found.revision > held.revision || data?.run.status !== "draft")) setLayer({ ...wanted, payslip: found });
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLElement | null>(null), lastCode = useRef<LastCode | null>(null);
  // One request after typing stops, not one per letter. Without a new search the page stays where it is.
  useEffect(() => { if (typed.trim() === search) return; const timer = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [typed, search]);
  // Fewer people after a refresh can leave the last page empty.
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : page;
  useEffect(() => { if (page > lastPage) setPage(lastPage); }, [page, lastPage]);
  // Closing a sheet or dialog gives focus back to the button that opened it, or to the heading when that button is gone.
  useEffect(() => {
    if (layer || !opener.current) return;
    const button = opener.current; opener.current = null;
    const timer = setTimeout(() => (button.isConnected ? button : heading.current)?.focus());
    return () => clearTimeout(timer);
  }, [layer]);
  const run = data && saved && saved.revision > data.run.revision ? saved : data?.run; // a change answers with the payroll as it is now
  // While people are being paid the page keeps up by itself, without a loading state: the search, the page and the focus stay.
  useKeepFresh(run?.status === "paying" && !remote.loading, () => Promise.all([remote.refresh(), elsewhere.refresh()]), run?.hold ? HELD_MS : FOLLOW_MS);
  if (!data || !run) return <div className="space-y-3">{allPayrolls}<ServerDataState embedded title="This payroll" error={remote.error} onRetry={reload} /></div>;

  const { payslips, total } = data, { totals, pay_again: again } = run, month = monthName(run.period), draft = run.status === "draft", moving = isPayingOrPaid(data.run); // the list's own version: right after approving, the payments are still being read
  const problems = draft ? data.problems : [], outOfDate = draft && data.out_of_date;
  const prepares = Boolean(status?.can_prepare), own = run.preparer?.user_id === user?.user_id, failures = run.payments?.failed || 0;
  const blocked = outOfDate ? "Refresh first, then submit." : problems.length ? "Fix what is listed below, then submit." : !totals.people ? "There is nobody in this payroll to submit." : "";
  const open = (next: Layer, button: HTMLElement) => { opener.current = button; setMovedOn(""); setFailed(""); setLayer(next); };
  const close = () => setLayer(null);
  const act = async (action: "refresh" | "submit" | "return" | "cancel" | "pay-again", done: string, body = {}, moved = MOVED_ON) => {
    setMovedOn("");
    try { const response = await api.post(`payroll/runs/${id}/${action}`, { revision: run.revision, ...body }); setSaved(response.data); notify.success(done); }
    catch (cause) { if (!moved.includes((cause as { code?: string } | null)?.code || "")) throw cause; setMovedOn("This payroll changed while you had it open."); } // not that nothing was done: an earlier try may have worked without its answer reaching us
    reload();
  };
  const refresh = async () => {
    setRefreshing(true); setFailed("");
    try { await act("refresh", "Payroll refreshed."); heading.current?.focus(); } catch (cause) { setFailed(getErrorMessage(cause)); } finally { setRefreshing(false); }
  };
  const flagsOf = (payslip: Payslip) => problems.filter(problem => problem.payslip_id === payslip.id).map(problem => flags[problem.code] || "Needs checking");
  const person = (payslip: Payslip) => <div className="min-w-0"><p className="break-words font-medium">{payslip.name}</p><p className="break-words text-xs text-muted-foreground">{[payslip.employee_id, payslip.job_title].filter(Boolean).join(" · ")}</p>
    {(payslip.left || flagsOf(payslip).length > 0) && <div className="mt-1 flex flex-wrap gap-1">{payslip.left && <Badge variant="outline">Left</Badge>}{flagsOf(payslip).map(flag => <Badge key={flag} variant="outline" className="border-amber-600/40 text-amber-700">{flag}</Badge>)}</div>}</div>;
  const paidInto = ({ paid_outside, bank }: Payslip) => paid_outside ? "Paid outside" : bank ? <>{bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span></> : <span className="text-muted-foreground">Not added</span>;
  const payment = (payslip: Payslip) => <PaymentStatus payslip={payslip} again={again?.payslip_ids.includes(payslip.id)} />;
  const net = (payslip: Payslip) => <span className={`font-medium tabular-nums ${payslip.net_minor < 0 ? "text-destructive" : ""}`}>{money(payslip.net_minor)}</span>;
  const openButton = (payslip: Payslip) => <Button size="sm" variant="outline" onClick={event => open({ kind: "payslip", id: payslip.id, name: payslip.name, payslip }, event.currentTarget)}>Open payslip<span className="sr-only"> for {payslip.name}</span></Button>;
  const payslip = wanted?.payslip;
  // Said once to screen readers when it happens, not every time a number moves.
  const news = run.status === "paying" ? run.hold ? `${holdTitle(run.hold)}. ${run.hold.reason}` : "This payroll is approved. Its payments are sent by themselves." : run.status === "paid" ? "This payroll is paid." : run.status === "part_paid" && !again ? `${people(failures)} could not be paid.` : "";
  const latest = listed ? remote : { ...elsewhere, reload: () => { elsewhere.reload(); reload(); } };

  return <div className="space-y-6">
    <header className="space-y-3">
      {allPayrolls}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-3"><h2 ref={heading} tabIndex={-1} className="rounded-sm text-xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{month}</h2><RunBadge run={run} /></div>
          <ul aria-label="Who did what" className="mt-2 space-y-0.5 text-sm text-muted-foreground"><li>Started by {whoName(run.created_by)}, {date(run.created_at)}</li>{run.submitted_at && <li>Submitted by {whoName(run.preparer)}, {date(run.submitted_at)}</li>}{run.returned && <li>{run.returned.by?.user_id === run.preparer?.user_id ? "Pulled back" : "Returned"} by {whoName(run.returned.by)}, {date(run.returned.at)}</li>}{run.approved_at && <li>Approved by {whoName(run.approver)}, {date(run.approved_at)}</li>}</ul></div>
        <div className="space-y-2 sm:text-right">
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {prepares && ["draft", "submitted"].includes(run.status) && <Button variant="outline" onClick={event => open({ kind: "cancel" }, event.currentTarget)}>Cancel payroll</Button>}
            {run.status === "submitted" && (own ? <Button variant="outline" onClick={event => open({ kind: "pull-back" }, event.currentTarget)}>Pull back</Button> : status?.can_approve && <Button variant="outline" onClick={event => open({ kind: "return" }, event.currentTarget)}>Return to preparer</Button>)}
            {draft && prepares && <Button disabled={Boolean(blocked) || remote.loading} aria-describedby={blocked ? "run-blocked" : undefined} onClick={event => open({ kind: "submit" }, event.currentTarget)}>Submit for approval</Button>}
            {run.status === "part_paid" && prepares && <Button variant={again ? "outline" : "default"} disabled={remote.loading} onClick={event => open({ kind: "again" }, event.currentTarget)}>{again ? "Change who is paid again" : "Pay again"}</Button>}
          </div>
          {draft && prepares && blocked && <p id="run-blocked" className="text-sm text-muted-foreground">{blocked}</p>}
        </div>
      </div>
    </header>

    {movedOn && <div role="alert" className={amberBox}><p className="font-medium">{movedOn}</p><p>{remote.loading ? "Loading the latest…" : remote.error ? "The latest could not be loaded." : "The latest is shown now. Check it before you do anything else."}</p></div>}
    {remote.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{remote.error}</p><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}
    {draft && run.returned?.reason && <section aria-label="Why it was returned" className={amberBox}><p className="font-medium">{whoName(run.returned.by)} returned this payroll</p><p className="break-words">{run.returned.reason}</p></section>}
    <p role="status" className="sr-only">{news}</p>
    {run.status === "paying" && <RunProgress run={run} />}
    {run.status === "part_paid" && !again && <section aria-label="Failed payments" className={amberBox}><p className="font-medium">{people(failures)} could not be paid</p><p className="max-w-prose">{run.payments?.paid ? "The other payments went through. " : ""}The list below says what went wrong with each one. {prepares ? "Pay again once their bank details are right." : "Someone who prepares payroll can ask to pay them again."}</p></section>}
    {(run.status === "submitted" || (run.status === "part_paid" && again)) && <Approval key={run.revision} run={run} own={own} canApprove={Boolean(status?.can_approve)} lastCode={lastCode} heading={heading}
      ready={!remote.loading && !remote.error && data.run.revision === run.revision}
      onOpen={({ payslip_id, name }, button) => open({ kind: "payslip", id: payslip_id, name }, button)}
      onApproved={next => { setMovedOn(""); setSaved(next); notify.success(`${month} approved.`); reload(); }}
      onMoved={(why = "") => { setMovedOn(why); reload(); }} onRefresh={remote.refresh} />}
    {run.status === "cancelled" && <p className="rounded-lg border bg-muted/50 p-4 text-sm md:px-6">This payroll was cancelled. Nobody is paid from it.</p>}
    {outOfDate && <section aria-labelledby="out-of-date" className={amberBox}><h3 id="out-of-date" className="font-medium">This draft is out of date</h3><p className="max-w-prose">Salaries, people, settings or bank details have changed since it was last worked out.{prepares ? " Refresh to use the latest. One-off pay and days you entered are kept." : " Someone who prepares payroll has to refresh it."}</p>
      {prepares && <Button size="sm" variant="outline" disabled={refreshing || remote.loading} aria-busy={refreshing} onClick={() => void refresh()}>{refreshing ? "Refreshing…" : "Refresh payroll"}</Button>}{failed && <p role="alert" className="text-destructive">{failed}</p>}</section>}
    {problems.length > 0 && <RunProblems problems={problems} onFix={prepares ? (fix, problem, button) => open(fix === "pay" ? { kind: "pay", userId: problem.user_id, name: problem.name } : { kind: "payslip", id: problem.payslip_id, name: problem.name }, button) : undefined} />}
    <RunTotals run={run} />
    {isPayingOrPaid(run) && <RunReports period={run.period} />}

    <Card className="min-w-0"><CardContent className="space-y-4 p-4 md:p-6">
      <div className="max-w-md space-y-2"><Label htmlFor="payslip-search">Search people in this payroll</Label><Input id="payslip-search" type="search" maxLength={100} placeholder="Name or employee ID" value={typed} onChange={event => setTyped(event.target.value)} /></div>
      <div aria-busy={remote.loading} className={remote.loading ? "opacity-60" : ""}>
        <span role="status" className="sr-only">{remote.loading ? "Loading people…" : ""}</span>
        {!payslips.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{search ? `Nobody matches “${search}”.` : "Nobody is in this payroll. People and pay shows who is included and when each person starts and leaves."}</p> : <>
          <ul aria-label="People in this payroll" className="divide-y rounded-lg border md:hidden">{payslips.map(item => <li key={item.id} className="space-y-3 p-4">
            {person(item)}
            <dl className="grid grid-cols-2 gap-3 text-sm"><div className="min-w-0"><dt className="text-xs text-muted-foreground">Gross pay</dt><dd className="break-words tabular-nums">{money(item.gross_minor)}</dd></div><div className="min-w-0"><dt className="text-xs text-muted-foreground">Take-home pay</dt><dd className="break-words">{net(item)}</dd></div><div className="col-span-2"><dt className="text-xs text-muted-foreground">{moving ? "Account" : "Paid into"}</dt><dd>{paidInto(item)}</dd></div>{moving && <div className="col-span-2"><dt className="mb-1 text-xs text-muted-foreground">Payment</dt><dd>{payment(item)}</dd></div>}</dl>
            {openButton(item)}
          </li>)}</ul>
          <div className="hidden md:block"><Table aria-label="People in this payroll"><TableHeader><TableRow><TableHead>Person</TableHead>{!moving && <><TableHead className="text-right">Gross pay</TableHead><TableHead className="text-right">Tax and deductions</TableHead></>}<TableHead className="whitespace-nowrap text-right">Take-home pay</TableHead><TableHead>{moving ? "Account" : "Paid into"}</TableHead>{moving && <TableHead>Payment</TableHead>}<TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>{payslips.map(item => <TableRow key={item.id}><TableCell>{person(item)}</TableCell>{!moving && <><TableCell className="whitespace-nowrap text-right tabular-nums">{money(item.gross_minor)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{money(item.net_minor - item.gross_minor)}</TableCell></>}<TableCell className="whitespace-nowrap text-right">{net(item)}</TableCell><TableCell>{paidInto(item)}</TableCell>{moving && <TableCell className="min-w-64 max-w-sm">{payment(item)}</TableCell>}<TableCell className="text-right">{openButton(item)}</TableCell></TableRow>)}</TableBody></Table></div>
        </>}
      </div>
      {total > PAGE_SIZE && <RecordPagination page={page} onChange={setPage} pagination={{ currentPage: page, totalPages: lastPage, totalItems: total }} />}
    </CardContent></Card>

    {layer?.kind === "submit" && <ReasonDialog title={`Submit ${month}?`} requireReason={false} variant="default" action="Submit for approval" onConfirm={() => act("submit", `${month} is waiting for approval.`)} onClose={close}
      description={`This locks the payslips of ${totals.people} ${totals.people === 1 ? "person" : "people"} and asks someone else to approve them. You can pull it back until they do.`}>
      <div><TakeHomeLedger totals={totals} /><div className="mt-2 rounded-md bg-muted px-3 py-1.5"><Ledger label="Sent by the wallet" rows={[{ label: "The wallet will send", note: "Before transfer fees", amount: totals.wallet_net_minor }]} /></div></div></ReasonDialog>}
    {layer?.kind === "return" && <ReasonDialog title={`Return ${month}`} action="Return payroll" missing="Say what to change." maxLength={500} onConfirm={reason => act("return", `${month} returned to ${whoName(run.preparer)}.`, { reason })} onClose={close} description={`It becomes a draft again and ${whoName(run.preparer)} sees your reason, so say what to change.`} />}
    {layer?.kind === "pull-back" && <ReasonDialog title={`Pull back ${month}?`} requireReason={false} variant="default" action="Pull back" onConfirm={() => act("return", `${month} is a draft again.`)} onClose={close} description="It becomes a draft again, so you can change it. You have to submit it again before it can be approved." />}
    {layer?.kind === "cancel" && <ReasonDialog title={`Cancel ${month}?`} requireReason={false} action="Cancel payroll" dismiss="Keep payroll" onConfirm={() => act("cancel", `${month} cancelled.`)} onClose={close} description="This can't be undone. Nobody is paid from it, and the payslips and changes in it are not carried over. You can start a new payroll for the same month." />}
    {layer?.kind === "again" && <PayAgain run={run} onClose={close} onSend={(payslip_ids, revision) => act("pay-again", "Sent for approval.", { payslip_ids, revision }, NOT_FAILED)} />}
    {layer?.kind === "pay" && <PaySheet userId={layer.userId} name={layer.name} onSaved={reload} onClose={close} />}
    {wanted && (payslip ? <PayslipSheet key={payslip.id} run={run} payslip={payslip} editable={draft && prepares} again={Boolean(again?.payslip_ids.includes(payslip.id))} latest={latest} onSaved={next => { setSaved(next); reload(); }} onClose={close} />
      : <WaitingSheet title={`Payslip for ${wanted.name}`} error={elsewhere.error || (elsewhere.data && !elsewhere.loading ? `${wanted.name} is no longer in this payroll.` : "")} onRetry={elsewhere.reload} onClose={close} />)}
  </div>;
}

export default function PayrollRunPage() {
  const { id = "" } = useParams();
  return <RunDetails key={id} id={id} />; // another payroll starts from nothing
}
