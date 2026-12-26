import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { Link } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import CodeConfirmDialog from "@stechad/ui/CodeConfirmDialog";
import { Skeleton } from "@stechad/ui/skeleton";
import api from "@stechad/platform-client/apiService";
import { date, money } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { useKeepFresh } from "../../../../hooks/useKeepFresh";
import { monthName } from "../../../../lib/payMonths";
import Ledger from "./Ledger";
import { PeopleToFix } from "./RunProblems";
import { amberBox, people, whoName } from "./runText";
import type { Blocker, PayrollRun, Payslip, RunApproval } from "./types";

// The last code this person asked for. It works only for the version of the payroll it was asked for, and only if the email went out.
export type LastCode = { revision: number; emailed: boolean; email?: string; expiresAt?: string };
type Failure = { status?: number; code?: string; retry_at?: string; blockers?: Blocker[] } | null;
const CHECK_MS = 5000, CHECKS = 24; // after a lost answer the payroll is read again for two minutes
const walletLink = "font-medium text-primary underline underline-offset-4";
const wallet = (label: string) => <Link to="/admin/payroll/wallet" className={walletLink}>{label}</Link>;

function NewAccounts({ payslips }: { payslips: Payslip[] }) {
  return <ul aria-label="People to pay again" className="divide-y rounded-md border">{payslips.map(({ id, name, net_minor, bank, payment }) => <li key={id} className="grid gap-x-6 gap-y-1 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
    <div className="min-w-0"><p className="break-words font-medium">{name}</p>
      <p className="break-words">{bank ? <>Into {bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span>, {bank.account_name}</> : "No bank account"}</p>
      {payment?.failure_reason && <p className="break-words text-muted-foreground">Last time: {payment.failure_reason}</p>}</div>
    <p className="font-medium tabular-nums">{money(net_minor)}</p>
  </li>)}</ul>;
}

type Props = {
  run: PayrollRun; own: boolean; canApprove: boolean;
  ready: boolean; // the page behind shows this version of the payroll and nothing newer is on its way
  lastCode: MutableRefObject<LastCode | null>; heading: RefObject<HTMLElement>;
  onOpen: (person: { payslip_id: string; name: string }, opener: HTMLElement) => void;
  onApproved: (run: PayrollRun) => void;
  onMoved: (why?: string) => void; // read the payroll again; `why` tells the person that nothing was done
  onRefresh: () => Promise<void>; // read the payroll again without a loading state
};
// A payroll, or a Pay again, that waits for approval: what leaves the wallet, what is in the way and, for someone who may,
// approving it with an emailed code. Rendered anew for every version of the payroll, so old figures and codes never meet a new one.
export default function Approval({ run, own, canApprove, ready, lastCode, heading, onOpen, onApproved, onMoved, onRefresh }: Props) {
  const { id, revision } = run, month = monthName(run.period), again = run.pay_again;
  const { data, loading, error, reload } = useRemoteData<RunApproval>(`payroll/runs/${id}/approval`);
  const [asking, setAsking] = useState(false), [failed, setFailed] = useState(""), [dialog, setDialog] = useState<{ email?: string; expiresAt?: string; resendAt?: number } | null>(null);
  // Refused with new blockers: they are shown at once, until the wallet has been read again.
  const [refused, setRefused] = useState<{ blockers: Blocker[]; before: RunApproval | null } | null>(null);
  // An approval without an answer may have gone through: how many more times to look before the person has to ask. Null when all is clear.
  const [checks, setChecks] = useState<number | null>(null), [failedRead, setFailedRead] = useState("");
  const panel = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null), back = useRef<HTMLElement | null>(null); // where focus goes when the dialog closes
  // Money and accounts may have changed while the person was elsewhere. Coming back from their email to type the code is not that.
  useKeepFresh(!dialog && !asking, reload);
  const newer = Boolean(data && data.run.revision !== revision), page = useRef({ onMoved, onRefresh });
  useEffect(() => { page.current = { onMoved, onRefresh }; });
  useEffect(() => { if (newer) page.current.onMoved(); }, [newer, data]);
  // This read is refused once someone else has approved, so the payroll is read again before anything is called an error.
  useEffect(() => {
    setFailedRead(""); if (!error) return;
    let gone = false;
    void page.current.onRefresh().then(() => { if (!gone) setFailedRead(error); });
    return () => { gone = true; };
  }, [error]);
  const look = () => { setChecks(CHECKS); void onRefresh(); };
  useKeepFresh(Boolean(checks), async () => { await onRefresh(); setChecks(left => left && left - 1); }, CHECK_MS);
  // The panel goes away by itself once the payroll moves on. Someone who was in it goes on from the month.
  useLayoutEffect(() => { const box = panel.current, month = heading.current; return () => { if (box?.contains(document.activeElement)) month?.focus(); }; }, [heading]);

  const request = async () => {
    try {
      const { data: sent } = await api.post(`payroll/runs/${id}/approval-code`, { revision });
      lastCode.current = { revision, emailed: true, email: sent.email, expiresAt: sent.expires_at };
      setDialog({ email: sent.email, expiresAt: sent.expires_at }); setChecks(null); // still waiting, and any earlier code is dead
    } catch (cause) { if ((cause as Failure)?.code === "EMAIL_UNAVAILABLE") lastCode.current = { revision, emailed: false }; throw cause; }
  };
  const movedOn = (cause: unknown) => {
    const code = (cause as Failure)?.code;
    if (code === "PAYROLL_CHANGED") onMoved(checks === null ? "Nothing was approved, because this payroll changed while you had it open." : "This payroll changed while you had it open.");
    else if (code === "PAYROLL_WRONG_STATUS") onMoved("This payroll is no longer waiting for approval.");
    else return false;
    back.current = heading.current; return true;
  };
  const start = async (button: HTMLElement) => {
    if (asking) return;
    back.current = button; setAsking(true); setFailed("");
    try { await request(); }
    catch (cause) {
      const { code, retry_at } = (cause || {}) as NonNullable<Failure>, last = lastCode.current;
      if (code === "CONFIRMATION_CODE_RECENT" && retry_at) {
        const works = !last || (last.emailed && last.revision === revision);
        // A code sent less than a minute ago still works, so go on to enter it.
        if (works) setDialog({ email: last?.email, expiresAt: last?.expiresAt, resendAt: Date.parse(retry_at) });
        else setFailed(`${last.emailed ? "This payroll changed after your last code was sent, so that code no longer works." : "Your last code could not be emailed."} You can ask for a new one in ${Math.max(1, Math.ceil((Date.parse(retry_at) - Date.now()) / 1000))} seconds.`);
      } else if (!movedOn(cause)) setFailed(getErrorMessage(cause));
    } finally { setAsking(false); }
  };
  const resend = async () => { try { await request(); } catch (cause) { if (movedOn(cause)) setDialog(null); throw cause; } };
  const approve = async (code: string) => {
    try { const response = await api.post(`payroll/runs/${id}/approve`, { revision, code }); back.current = heading.current; onApproved(response.data); }
    catch (cause) {
      const failure = cause as Failure;
      if (movedOn(cause)) return;
      if (failure?.code === "PAYROLL_APPROVAL_BLOCKED") { setChecks(null); setRefused({ blockers: failure.blockers || [], before: data }); back.current = title.current; setFailed("Nothing was approved or paid, because something got in the way just then. Look at the latest, then try again."); reload(); return; }
      // The payroll is read again behind the dialog, which goes away by itself if this did approve it.
      if (!failure?.status || failure.status >= 500) { look(); throw new Error("No answer came back, so this may have been approved. If it was, this closes by itself in a minute or two. If it doesn't, cancel and check again."); }
      setChecks(null); throw cause;
    }
  };

  const blockers = refused && refused.before === data ? refused.blockers : data?.blockers || [];
  const checking = loading || Boolean(error && !failedRead), current = Boolean(data) && ready && !loading && !error && !newer, sends = Boolean(data?.transfers);
  const blocked = blockers.length ? "Sort out what is listed above, then check again." : "";
  return <section ref={panel} aria-labelledby="approval" className="overflow-hidden rounded-lg border">
    <div className="space-y-1 border-b bg-muted/50 px-4 py-3 text-sm md:px-6"><h3 ref={title} id="approval" tabIndex={-1} className="rounded-sm text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{data?.may_approve ? again ? "Approve paying again" : `Approve ${month}` : "Waiting for approval"}</h3>
      {again && <p>{whoName(again.by)} asked to pay {people(again.payslip_ids.length)} again, {date(again.at)}.</p>}
      {data?.why_not && <p className="font-medium">{data.why_not.message}</p>}
      <p className="max-w-prose">{again ? "Nobody is paid again until this is approved." : "Nobody is paid and nothing can be changed until this is approved."}{!again && (own ? " Pull it back if you need to change something." : canApprove ? ` If something is wrong, return it and tell ${whoName(run.preparer)} what to change.` : "")}</p>
      <p role="status" className={data ? "sr-only" : "pt-1 text-muted-foreground"}>{checking ? "Checking the wallet balance. This can take a few seconds…" : ""}</p></div>
    <div className="space-y-4 p-4 md:px-6">
      {checks !== null && <div className={amberBox}><div role="status"><p className="font-medium">No answer came back, so this may have been approved</p><p>{checks ? "This page looks every few seconds, and changes by itself if it was." : "It stopped looking by itself. Check before you do anything else."}</p></div>
        <Button size="sm" variant="outline" aria-disabled={checks > 0} onClick={() => { if (!checks) look(); }}>{checks ? "Checking…" : "Check whether it was approved"}</Button></div>}
      {!data && checking && <Skeleton className="h-32 w-full max-w-xl rounded-md" />}
      {error && failedRead && <div role="alert" className="space-y-2 text-sm"><p className="text-destructive">{data ? "The wallet could not be checked again" : "What approving would send could not be loaded"}. {error}</p><Button size="sm" variant="outline" onClick={() => { onMoved(); reload(); }}>Try again</Button></div>}
      {data && <div aria-busy={loading} className={`max-w-xl space-y-4 ${loading || newer ? "opacity-60" : ""}`}>
        {sends ? <>
          <Ledger label="What leaves the wallet" rows={[{ label: `Take-home pay for ${people(data.transfers)}`, amount: data.net_minor }, { label: "Transfer fees", note: "Expected", amount: data.fees_minor }, { label: "Leaves the wallet", amount: data.total_minor, total: true }]} />
          {data.balance_minor !== null ? <div className="rounded-md bg-muted px-3 py-1.5"><Ledger label="The wallet" rows={[{ label: "In the wallet now", amount: data.balance_minor }, data.shortfall_minor ? { label: "Short by", amount: data.shortfall_minor, total: true } : { label: "Left after paying", amount: data.balance_minor - data.total_minor, total: true }]} /></div>
            : !blockers.some(blocker => blocker.code === "wallet_missing") && <p className="rounded-md bg-muted px-3 py-2 text-sm">The wallet balance could not be read just now.</p>}
        </> : <p className="text-sm">Nothing leaves the wallet: everyone is paid outside Stechad or takes nothing home. Approving finishes this payroll.</p>}
        {data.payslips && <NewAccounts payslips={data.payslips} />}
        {blockers.length > 0 && <section aria-labelledby="approval-blockers" className="overflow-hidden rounded-lg border border-amber-600/40"><h4 id="approval-blockers" className="bg-amber-50 px-4 py-3 text-sm font-semibold">{blockers.length === 1 ? "1 thing" : `${blockers.length} things`} in the way of approving</h4>
          <ul className="divide-y">{blockers.map(({ code, message, people: about }) => <li key={code} className="space-y-3 px-4 py-3 text-sm"><p className="break-words">{message}</p>
            {code.startsWith("wallet_") && code !== "wallet_unreachable" && <p>{wallet(code === "wallet_short" ? "Add money to the wallet" : "Open the wallet")}</p>}
            {about.length > 0 && <PeopleToFix label={message} people={about} fixes={[["payslip", "Open payslip"]]} onFix={(_, person, opener) => onOpen(person, opener)} />}</li>)}</ul></section>}
      </div>}
      {failed && <p role="alert" className="max-w-prose text-sm text-destructive">{failed}</p>}
      {data && <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {data.may_approve && <Button disabled={!current || asking || Boolean(blocked)} aria-busy={asking} aria-describedby="approval-next" onClick={event => void start(event.currentTarget)}>{asking ? "Sending code…" : "Email me a code to approve"}</Button>}
          <Button variant="outline" disabled={loading || asking} onClick={() => { setFailed(""); reload(); }}>{loading ? "Checking…" : sends ? "Check the wallet again" : "Check again"}</Button>
        </div>
        {data.may_approve && <p id="approval-next" className="max-w-prose text-sm text-muted-foreground">{blocked || (sends ? "The code has six digits. No money is sent until you enter it." : "The code has six digits. Nothing is approved until you enter it.")}</p>}
      </div>}
    </div>
    {dialog && data && <CodeConfirmDialog variant="default" title={again ? `Approve paying again for ${month}` : `Approve ${month}`}
      description={`${dialog.email ? `We emailed a six-digit code to ${dialog.email}.` : "If you were sent a code for this payroll in the last minute, enter it."} ${sends ? "Money is sent as soon as you confirm, and STECHAD can't call it back." : "Confirm to finish this payroll."}`}
      action={sends ? `Send ${money(data.net_minor)} to ${people(data.transfers)}` : "Approve payroll"} busyAction="Approving…"
      resendAt={dialog.resendAt} expiresAt={dialog.expiresAt} returnFocus={{ get current() { return back.current?.isConnected && !back.current.matches(":disabled") ? back.current : heading.current; } }} onConfirm={approve} onResend={resend} onClose={() => setDialog(null)} />}
  </section>;
}
