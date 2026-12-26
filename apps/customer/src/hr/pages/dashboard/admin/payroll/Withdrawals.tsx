import { useEffect, useRef, useState } from "react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import { RadioGroup, RadioGroupItem } from "@stechad/ui/radio-group";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { Skeleton } from "@stechad/ui/skeleton";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date, money } from "@stechad/platform-client/contracts/billing";
import RecordPagination from "../../../../../components/RecordPagination";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import TextField from "../../../../components/TextField";
import { useKeepFresh } from "../../../../hooks/useKeepFresh";
import { toMinor } from "../../../../lib/money";
import ApprovalPanel, { type LastCode } from "./ApprovalPanel";
import LostAnswer from "./LostAnswer";
import { amberBox, whoName } from "./runText";
import type { Account, Blocker, Withdrawal, WithdrawalApproval } from "./types";
import { noAnswer, useLookAgain } from "./useLookAgain";

type Page = { withdrawals: Withdrawal[]; total: number };
const PAGE_SIZE = 10, FOLLOW_MS = 5000;
const MIN_MINOR = 100, MAX_MINOR = 100_000_000; // one transfer carries at most ₦1,000,000
const CHANGED = "This withdrawal changed while you had it open."; // not that nothing was done: an earlier try may have worked without its answer reaching us
const amber = "border-amber-600/40 text-amber-700";
const labels: Record<Withdrawal["status"], [string, string]> = {
  waiting: ["Waiting for approval", amber], sending: ["Being sent", amber], succeeded: ["Sent", "border-emerald-600/40 text-emerald-700"],
  failed: ["Failed", "border-red-600/40 text-red-700"], cancelled: ["Cancelled", "text-muted-foreground"],
};
const ends: Partial<Record<Withdrawal["status"], string>> = { succeeded: "sent", failed: "failed", cancelled: "cancelled" };

function AskDialog({ path, account, onAsked, onRefused, onClose }: { path: string; account: Account; onAsked: (withdrawal: Withdrawal) => void; onRefused: (unsure: boolean) => void; onClose: () => void }) {
  const [how, setHow] = useState("amount"), [amount, setAmount] = useState(""), [wrong, setWrong] = useState("");
  const minor = toMinor(amount, MAX_MINOR), all = how === "everything";
  const validate = () => {
    if (all || (minor !== null && minor >= MIN_MINOR)) return true;
    setWrong("Enter an amount from ₦1 to ₦1,000,000."); document.getElementById("withdraw-amount")?.focus(); return false;
  };
  const ask = async () => {
    try { onAsked((await api.post(path, all ? { everything: true } : { amount_minor: minor })).data); }
    catch (cause) {
      onRefused(noAnswer(cause)); // someone else may have asked just before
      if (noAnswer(cause)) throw new Error("No answer came back, so this may have been asked for. If it was, this closes by itself in a minute or two. If it doesn't, cancel and check again.");
      const blockers = (cause as { blockers?: Blocker[] } | null)?.blockers;
      throw blockers?.length ? new Error(blockers.map(({ message }) => message).join(" ")) : cause;
    }
  };
  return <ReasonDialog title="Withdraw money" requireReason={false} variant="default" action="Ask for approval" validate={validate} onConfirm={ask} onClose={onClose}
    description={`It goes to your company bank account: ${account.bank_name} ${account.account_number}, ${account.account_name}. Someone else approves it with an emailed code before it is sent. An owner may do that alone only when nobody else can.`}>
    <RadioGroup aria-label="How much to withdraw" value={how} onValueChange={value => { setHow(value); setWrong(""); }}>
      <div className="flex items-center gap-2"><RadioGroupItem id="withdraw-some" value="amount" /><Label htmlFor="withdraw-some">An amount</Label></div>
      <div className="flex items-start gap-2"><RadioGroupItem id="withdraw-all" className="mt-1" value="everything" aria-describedby="withdraw-all-note" /><div className="space-y-1"><Label htmlFor="withdraw-all">Everything in the wallet</Label><p id="withdraw-all-note" className="text-xs text-muted-foreground">The balance less FairsurePay's fee, at most ₦1,000,000 at a time.</p></div></div>
    </RadioGroup>
    {!all && <TextField id="withdraw-amount" label="Amount" prefix="₦" inputMode="decimal" autoComplete="off" value={amount} error={wrong} hint="From ₦1 to ₦1,000,000. FairsurePay's fee comes on top." onChange={event => { setAmount(event.target.value); setWrong(""); }} />}
  </ReasonDialog>;
}

const Row = ({ row }: { row: Withdrawal }) => {
  const [label, tone] = labels[row.status], { account } = row;
  return <li className="grid gap-x-6 gap-y-2 p-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
    <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline" className={`whitespace-nowrap ${tone}`}>{label}</Badge><span className="break-words">To {account.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {account.account_number.slice(-4)}</span>, {account.account_name}</span></div>
      {row.failure_reason && <p className="max-w-prose break-words">{row.failure_reason}</p>}
      <p className="text-xs text-muted-foreground">{[`Asked for by ${whoName(row.asked_by)}, ${date(row.asked_at)}`, row.approved_at && `approved by ${whoName(row.approved_by)}, ${date(row.approved_at)}`, row.settled_at && ends[row.status] && `${ends[row.status]} ${date(row.settled_at)}`].filter(Boolean).join(" · ")}</p></div>
    <div className="tabular-nums sm:text-right"><p className="font-medium">{money(row.amount_minor)}</p>{row.fee_minor !== null && <p className="text-xs text-muted-foreground">{money(row.fee_minor)} fee</p>}</div>
  </li>;
};

type Props = { path: string; account: Account; canAsk: boolean; onSettled: () => void }; // onSettled: the balance has moved
// Money from the wallet back to the company bank account: one person asks, a second approves.
export default function Withdrawals({ path, account, canAsk, onSettled }: Props) {
  const [page, setPage] = useState(1), [saved, setSaved] = useState<{ row: Withdrawal; before: Page | null } | null>(null), [movedOn, setMovedOn] = useState("");
  const [layer, setLayer] = useState<"ask" | Withdrawal | null>(null); // a withdrawal here is the one to cancel
  // The first page is always read: only one can be unfinished, so it is the newest.
  const first = useRemoteData<Page>(path, { page: 1, size: PAGE_SIZE }), other = useRemoteData<Page>(page > 1 ? path : null, { page, size: PAGE_SIZE });
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLElement | null>(null), lastCode = useRef<LastCode | null>(null);
  // A change answers with the withdrawal as it is now, before the list has been read again.
  const read = first.data?.withdrawals || [], now = saved?.before === first.data ? saved?.row : undefined;
  const newest = now ? [now, ...read.filter(row => row.id !== now.id)] : read, latest: Withdrawal | undefined = newest[0];
  const waiting = latest?.status === "waiting" ? latest : null, sending = latest?.status === "sending";
  useKeepFresh(sending && !first.loading, first.refresh, FOLLOW_MS);
  const settle = useRef(() => {}), unfinished = useRef<string | null>(null);
  useEffect(() => { settle.current = () => {
    onSettled();
    if (latest?.status === "succeeded") notify.success(`${money(latest.amount_minor)} was sent to your bank account.`); else if (latest) notify.error(`The withdrawal of ${money(latest.amount_minor)} failed.`);
  }; });
  const { id, status } = latest || {};
  useEffect(() => { // it can go from waiting to sent between two reads, after an approval whose answer was lost
    if (id && unfinished.current === id && (status === "succeeded" || status === "failed")) settle.current();
    unfinished.current = id && (status === "waiting" || status === "sending") ? id : null;
  }, [id, status]);
  // Asked for or cancelled without an answer. `id` is the newest one then: it was asked for once there is a newer one, and cancelled or
  // approved once that one no longer waits.
  const { checks, look, clear } = useLookAgain(first.refresh), [lost, setLost] = useState<{ done: "asked for" | "cancelled"; id?: string }>({ done: "asked for" });
  const found = checks !== null && (lost.done === "asked for" ? id : waiting?.id) !== lost.id;
  const report = useRef(() => {});
  useEffect(() => { report.current = () => {
    if (lost.done === "asked for") { if (waiting) notify.success(`${money(waiting.amount_minor)} is waiting for approval.`); }
    else if (newest.find(row => row.id === lost.id)?.status === "cancelled") notify.success("Withdrawal cancelled."); else setMovedOn(CHANGED);
  }; });
  useEffect(() => { if (found) { clear(); setLayer(null); report.current(); } }, [found, clear]);
  const unsure = (done: typeof lost.done, id?: string) => { setLost({ done, id }); look(); };
  // Asking and cancelling take away the button that opened the dialog, so focus goes to the heading.
  useEffect(() => {
    if (layer || !opener.current) return;
    const button = opener.current; opener.current = null;
    const timer = setTimeout(() => (button.isConnected ? button : heading.current)?.focus());
    return () => clearTimeout(timer);
  }, [layer]);

  const open = (next: "ask" | Withdrawal, button: HTMLElement) => { opener.current = button; setMovedOn(""); setLayer(next); };
  const save = (row: Withdrawal, done: string) => { setSaved({ row, before: first.data }); clear(); setMovedOn(""); setPage(1); notify.success(done); void first.refresh(); };
  const cancel = async ({ id, revision }: Withdrawal) => {
    try { save((await api.post(`${path}/${id}/cancel`, { revision })).data, "Withdrawal cancelled."); }
    catch (cause) {
      if (noAnswer(cause)) { unsure("cancelled", id); throw new Error("No answer came back, so this may have been cancelled. If it was, this closes by itself in a minute or two. If it doesn't, close it and check again."); }
      clear();
      if (!["PAYROLL_CHANGED", "PAYROLL_WRONG_STATUS"].includes((cause as { code?: string } | null)?.code || "")) { void first.refresh(); throw cause; }
      setMovedOn(CHANGED); first.reload();
    }
  };
  const list = page > 1 ? other : first, rows = page > 1 ? other.data?.withdrawals : first.data && newest, total = first.data?.total || 0;
  return <>
    {movedOn && <div role="alert" className={amberBox}><p className="font-medium">{movedOn}</p><p>{first.loading ? "Loading the latest…" : first.error ? "The latest could not be loaded." : "The latest is shown now. Check it before you do anything else."}</p></div>}
    {checks !== null && <LostAnswer what={lost.done === "asked for" ? "your withdrawal" : "this withdrawal"} done={lost.done} checks={checks} heading={heading} onCheck={look} />}
    {waiting && <ApprovalPanel<WithdrawalApproval, Withdrawal> key={`${waiting.id}:${waiting.revision}`} path={`${path}/${waiting.id}`} revision={waiting.revision} thing="withdrawal" title="Approve this withdrawal"
      asked={`${whoName(waiting.asked_by)} asked to withdraw ${money(waiting.amount_minor)}, ${date(waiting.asked_at)}.`} meaning="No money leaves the wallet until this is approved."
      describe={({ withdrawal: { revision, amount_minor, account: to } }) => ({
        revision, sends: true, line: { label: `To ${to.bank_name} ${to.account_number}, ${to.account_name}`, amount: amount_minor }, left: "Left in the wallet",
        confirm: { title: "Approve this withdrawal", description: `It goes to ${to.bank_name} ${to.account_number}, ${to.account_name}, as soon as you confirm, and STECHAD can't call it back.`, action: `Send ${money(amount_minor)}` },
      })}
      ready={!first.loading && !first.error} lastCode={lastCode} heading={heading} onApproved={now => save(now, "Withdrawal approved.")} onMoved={(why = "") => { setMovedOn(why); first.reload(); }} onRefresh={first.refresh} />}
    <section aria-labelledby="wallet-withdrawals" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1"><h3 ref={heading} id="wallet-withdrawals" tabIndex={-1} className="rounded-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Withdrawals</h3>
          <p className="max-w-prose text-sm text-muted-foreground">Money can only go back to your company bank account: {account.bank_name} <span className="tabular-nums">{account.account_number}</span>, {account.account_name}. To change it, contact STECHAD support.</p></div>
        {/* Keys, so that the button that opened a dialog never turns into the other one and keeps the focus. */}
        {waiting ? <Button key="cancel" variant="outline" onClick={event => open(waiting, event.currentTarget)}>Cancel withdrawal</Button> : canAsk && first.data && !sending && <Button key="ask" variant="outline" onClick={event => open("ask", event.currentTarget)}>Withdraw money</Button>}
      </div>
      {list.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{rows ? "This list could not be checked again" : "The withdrawals could not be loaded"}. {list.error}</p><Button size="sm" variant="outline" onClick={list.reload}>Try again</Button></div>}
      {!rows ? !list.error && <Skeleton className="h-20 w-full rounded-lg" />
        : !rows.length ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing has been withdrawn.</p>
          : <ul aria-label="Withdrawals" className="divide-y rounded-lg border">{rows.map(row => <Row key={row.id} row={row} />)}</ul>}
      {total > PAGE_SIZE && <RecordPagination page={page} onChange={setPage} pagination={{ currentPage: page, totalPages: Math.ceil(total / PAGE_SIZE), totalItems: total }} />}
    </section>
    {layer === "ask" && <AskDialog path={path} account={account} onAsked={withdrawal => save(withdrawal, `${money(withdrawal.amount_minor)} is waiting for approval.`)} onRefused={lost => { if (lost) unsure("asked for", id); else { clear(); void first.refresh(); } }} onClose={() => setLayer(null)} />}
    {layer && layer !== "ask" && <ReasonDialog title="Cancel this withdrawal?" requireReason={false} action="Cancel withdrawal" dismiss="Keep it" onConfirm={() => cancel(layer)} onClose={() => setLayer(null)} description={`${money(layer.amount_minor)} stays in the wallet. You can ask for a new withdrawal later.`} />}
  </>;
}
