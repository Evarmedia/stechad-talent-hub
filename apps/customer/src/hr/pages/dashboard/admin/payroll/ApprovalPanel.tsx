import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { Button } from "@stechad/ui/button";
import CodeConfirmDialog from "@stechad/ui/CodeConfirmDialog";
import { Skeleton } from "@stechad/ui/skeleton";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { useKeepFresh } from "../../../../hooks/useKeepFresh";
import Ledger from "./Ledger";
import LostAnswer from "./LostAnswer";
import type { ApprovalAnswer, Blocker } from "./types";
import { noAnswer, useLookAgain } from "./useLookAgain";

// The last code this person asked for. It works only for the version of the thing it was asked for, and only if the email went out.
export type LastCode = { revision: number; emailed: boolean; email?: string; expiresAt?: string };
type Failure = { status?: number; code?: string; retry_at?: string; blockers?: Blocker[] } | null;
type Props<Answer, Approved> = {
  path: string; revision: number; thing: "payroll" | "withdrawal";
  title: string; asked: string | null; meaning: string; // the heading for someone who may approve, who asked for it, and what waiting for approval means
  // What the answer says: the first line of the ledger, what is left afterwards, and the words of the dialog. `sends` is false when no money moves.
  describe: (answer: Answer) => { revision: number; sends: boolean; line: { label: string; amount: number }; left: string; more?: ReactNode; confirm: { title: string; description: string; action: string } };
  solve?: (blocker: Blocker) => ReactNode; // where a blocker is solved
  ready: boolean; // the page behind shows this version and nothing newer is on its way
  lastCode: MutableRefObject<LastCode | null>; heading: RefObject<HTMLElement>;
  onApproved: (now: Approved) => void;
  onMoved: (why?: string) => void; // read it again; `why` tells the person that nothing was done
  onRefresh: () => Promise<void>; // read it again without a loading state
};
// Something that sends money and waits for a second person: what leaves the wallet, what is in the way and, for someone who may,
// approving it with an emailed code. Render it anew for every version, so old figures and codes never meet a new one.
export default function ApprovalPanel<Answer extends ApprovalAnswer, Approved>({ path, revision, thing, title: canTitle, asked, meaning, describe, solve, ready, lastCode, heading, onApproved, onMoved, onRefresh }: Props<Answer, Approved>) {
  const { data, loading, error, reload } = useRemoteData<Answer>(`${path}/approval`), shown = data && describe(data);
  const [asking, setAsking] = useState(false), [failed, setFailed] = useState(""), [dialog, setDialog] = useState<{ email?: string; expiresAt?: string; resendAt?: number } | null>(null);
  // Refused with new blockers: they are shown at once, until the wallet has been read again.
  const [refused, setRefused] = useState<{ blockers: Blocker[]; before: Answer | null } | null>(null);
  const [failedRead, setFailedRead] = useState(""), { checks, look, clear } = useLookAgain(onRefresh); // an approval without an answer may have gone through
  const panel = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null), back = useRef<HTMLElement | null>(null); // where focus goes when the dialog closes
  // Money and accounts may have changed while the person was elsewhere. Coming back from their email to type the code is not that.
  useKeepFresh(!dialog && !asking, reload);
  const newer = Boolean(shown && shown.revision !== revision), page = useRef({ onMoved, onRefresh });
  useEffect(() => { page.current = { onMoved, onRefresh }; });
  useEffect(() => { if (newer) page.current.onMoved(); }, [newer, data]);
  // This read is refused once someone else has approved, so the page is read again before anything is called an error.
  useEffect(() => {
    setFailedRead(""); if (!error) return;
    let gone = false;
    void page.current.onRefresh().then(() => { if (!gone) setFailedRead(error); });
    return () => { gone = true; };
  }, [error]);
  // The panel goes away by itself once this moves on. Someone who was in it goes on from the heading of the page.
  useLayoutEffect(() => { const box = panel.current, next = heading.current; return () => { if (box?.contains(document.activeElement)) next?.focus(); }; }, [heading]);

  const request = async () => {
    try {
      const { data: sent } = await api.post(`${path}/approval-code`, { revision });
      lastCode.current = { revision, emailed: true, email: sent.email, expiresAt: sent.expires_at };
      setDialog({ email: sent.email, expiresAt: sent.expires_at }); clear(); // still waiting, and any earlier code is dead
    } catch (cause) { if ((cause as Failure)?.code === "EMAIL_UNAVAILABLE") lastCode.current = { revision, emailed: false }; throw cause; }
  };
  const movedOn = (cause: unknown) => {
    const code = (cause as Failure)?.code;
    if (code === "PAYROLL_CHANGED") onMoved(checks === null ? `Nothing was approved, because this ${thing} changed while you had it open.` : `This ${thing} changed while you had it open.`);
    else if (code === "PAYROLL_WRONG_STATUS") onMoved(`This ${thing} is no longer waiting for approval.`);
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
        else setFailed(`${last.emailed ? `This ${thing} changed after your last code was sent, so that code no longer works.` : "Your last code could not be emailed."} You can ask for a new one in ${Math.max(1, Math.ceil((Date.parse(retry_at) - Date.now()) / 1000))} seconds.`);
      } else if (!movedOn(cause)) setFailed(getErrorMessage(cause));
    } finally { setAsking(false); }
  };
  const resend = async () => { try { await request(); } catch (cause) { if (movedOn(cause)) setDialog(null); throw cause; } };
  const approve = async (code: string) => {
    try { const response = await api.post(`${path}/approve`, { revision, code }); back.current = heading.current; onApproved(response.data); }
    catch (cause) {
      const failure = cause as Failure;
      if (movedOn(cause)) return;
      if (["PAYROLL_APPROVAL_BLOCKED", "PAYROLL_WITHDRAWAL_BLOCKED"].includes(failure?.code || "")) { clear(); setRefused({ blockers: failure?.blockers || [], before: data }); back.current = title.current; setFailed(`Nothing was approved or ${thing === "payroll" ? "paid" : "sent"}, because something got in the way just then. Look at the latest, then try again.`); reload(); return; }
      // It is read again behind the dialog, which goes away by itself if this did approve it.
      if (noAnswer(cause)) { look(); throw new Error("No answer came back, so this may have been approved. If it was, this closes by itself in a minute or two. If it doesn't, cancel and check again."); }
      clear(); throw cause;
    }
  };

  const blockers = refused && refused.before === data ? refused.blockers : data?.blockers || [];
  const checking = loading || Boolean(error && !failedRead), current = Boolean(data) && ready && !loading && !error && !newer, sends = shown?.sends;
  const blocked = blockers.length ? "Sort out what is listed above, then check again." : "";
  return <section ref={panel} aria-labelledby="approval" className="overflow-hidden rounded-lg border">
    <div className="space-y-1 border-b bg-muted/50 px-4 py-3 text-sm md:px-6"><h3 ref={title} id="approval" tabIndex={-1} className="rounded-sm text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{data?.may_approve ? canTitle : "Waiting for approval"}</h3>
      {asked && <p>{asked}</p>}
      {data?.why_not && <p className="font-medium">{data.why_not.message}</p>}
      <p className="max-w-prose">{meaning}</p>
      <p role="status" className={data ? "sr-only" : "pt-1 text-muted-foreground"}>{checking ? "Checking the wallet balance. This can take a few seconds…" : ""}</p></div>
    <div className="space-y-4 p-4 md:px-6">
      {checks !== null && <LostAnswer what="this" done="approved" checks={checks} onCheck={look} />}
      {!data && checking && <Skeleton className="h-32 w-full max-w-xl rounded-md" />}
      {error && failedRead && <div role="alert" className="space-y-2 text-sm"><p className="text-destructive">{data ? "The wallet could not be checked again" : "What approving would send could not be loaded"}. {error}</p><Button size="sm" variant="outline" onClick={() => { onMoved(); reload(); }}>Try again</Button></div>}
      {data && shown && <div aria-busy={loading} className={`max-w-xl space-y-4 ${loading || newer ? "opacity-60" : ""}`}>
        {sends ? <>
          <Ledger label="What leaves the wallet" rows={[shown.line, { label: "Transfer fees", note: "Expected", amount: data.fees_minor }, { label: "Leaves the wallet", amount: data.total_minor, total: true }]} />
          {data.balance_minor !== null ? <div className="rounded-md bg-muted px-3 py-1.5"><Ledger label="The wallet" rows={[{ label: "In the wallet now", amount: data.balance_minor }, data.shortfall_minor ? { label: "Short by", amount: data.shortfall_minor, total: true } : { label: shown.left, amount: data.balance_minor - data.total_minor, total: true }]} /></div>
            : !blockers.some(blocker => blocker.code === "wallet_missing") && <p className="rounded-md bg-muted px-3 py-2 text-sm">The wallet balance could not be read just now.</p>}
        </> : null}
        {shown.more}
        {blockers.length > 0 && <section aria-labelledby="approval-blockers" className="overflow-hidden rounded-lg border border-amber-600/40"><h4 id="approval-blockers" className="bg-amber-50 px-4 py-3 text-sm font-semibold">{blockers.length === 1 ? "1 thing" : `${blockers.length} things`} in the way of approving</h4>
          <ul className="divide-y">{blockers.map(blocker => <li key={blocker.code} className="space-y-3 px-4 py-3 text-sm"><p className="break-words">{blocker.message}</p>{solve?.(blocker)}</li>)}</ul></section>}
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
    {dialog && shown && <CodeConfirmDialog variant="default" title={shown.confirm.title}
      description={`${dialog.email ? `We emailed a six-digit code to ${dialog.email}.` : `If you were sent a code for this ${thing} in the last minute, enter it.`} ${shown.confirm.description}`}
      action={shown.confirm.action} busyAction="Approving…"
      resendAt={dialog.resendAt} expiresAt={dialog.expiresAt} returnFocus={{ get current() { return back.current?.isConnected && !back.current.matches(":disabled") ? back.current : heading.current; } }} onConfirm={approve} onResend={resend} onClose={() => setDialog(null)} />}
  </section>;
}
