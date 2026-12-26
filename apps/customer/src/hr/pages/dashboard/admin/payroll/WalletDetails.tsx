import { useEffect, useRef, useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { date, money } from "@stechad/platform-client/contracts/billing";
import RecordPagination from "../../../../../components/RecordPagination";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { usePayroll } from "../../../../hooks/usePayroll";
import { fromMinor } from "../../../../lib/money";
import type { Account } from "./types";
import Withdrawals from "./Withdrawals";

type Transaction = { id: string; type: "deposit" | "payment" | "other"; status: "successful" | "pending" | "failed"; amount_minor: number; charge_minor: number | null; balance_after_minor: number | null; narration: string | null; created_at: string | null };
export type PayrollWallet = {
  status: "active" | "frozen" | "closed"; opened_at: string | null; frozen_at: string | null; account: { bank_name: string | null; account_number: string }; tier: string | null; live: boolean; balance_minor: number | null;
  spending: { restricted: boolean; limit_minor: number | null; explanation: string | null }; deposit_charge: { rate_bp: number; cap_minor: number }; transactions: Transaction[] | null; total: number | null;
  withdrawal_account: Account; // the only account money can be withdrawn to
};

const PAGE_SIZE = 25;
const amber = "border-amber-600/40 text-amber-700";
const amberBox = "space-y-1 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm";
const kinds = { deposit: "Money in", payment: "Payment", other: "Other" };
const signed = ({ type, amount_minor }: Transaction) => `${type === "deposit" ? "+" : type === "payment" ? "−" : ""}${money(amount_minor)}`;
const when = (row: Transaction) => row.created_at ? date(row.created_at) : "Date not given";
const naira = (minor: number) => `₦${fromMinor(minor)}`;

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"" | "copied" | "failed">(""), timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    // The browser can refuse, or have no clipboard on an insecure page.
    try { await navigator.clipboard.writeText(value); setState("copied"); } catch { setState("failed"); }
    clearTimeout(timer.current); timer.current = setTimeout(() => setState(""), 4000);
  };
  return <span className="inline-flex flex-wrap items-center gap-2"><Button type="button" size="sm" variant="outline" onClick={() => void copy()}>{state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{state === "copied" ? "Copied" : "Copy"}<span className="sr-only"> {label}</span></Button>
    <span role="status" className={state === "failed" ? "text-xs text-destructive" : "sr-only"}>{state === "failed" ? "Your browser didn't allow it. Select it and copy it yourself." : state === "copied" ? `The ${label} is copied.` : ""}</span></span>;
}

const What = ({ row }: { row: Transaction }) => <><span className="mr-2 font-medium">{kinds[row.type] || kinds.other}</span>{row.status !== "successful" && <Badge variant="outline" className={row.status === "failed" ? "border-destructive/40 text-destructive" : amber}>{row.status === "failed" ? "Failed" : "Pending"}</Badge>}{row.narration && <span className="block break-words text-xs text-muted-foreground">{row.narration}</span>}</>;

const NOT_THEIRS = ["PAYROLL_WALLET_NOT_FOUND", "ORGANIZATION_OWNER_REQUIRED"];

// The wallet once it is open. It keeps working with payroll off or out of the plan, because the money is still the organization's.
// With `organizationId` it is the owners' own door, which needs no HR access and also works while the organization is deactivated.
// There it shows nothing at all unless there is an open wallet, or someone is waiting for one.
export default function WalletDetails({ organizationId }: { organizationId?: string }) {
  const door = organizationId && `organizations/${encodeURIComponent(organizationId)}/payroll-wallet`, titleId = door ? "payroll-wallet" : "wallet-title", title = door ? "Payroll wallet" : "Wallet";
  const { data: status } = usePayroll();
  const [page, setPage] = useState(1), [total, setTotal] = useState(0);
  const remote = useRemoteData<PayrollWallet>(door || "payroll/wallet", { page, size: PAGE_SIZE }), { data, loading, error, code, reload } = remote;
  // Remembered, so Previous and Next still work when the bank can't be reached for one page. The last page can also empty.
  useEffect(() => {
    if (data?.total == null) return;
    setTotal(data.total); const last = Math.max(1, Math.ceil(data.total / PAGE_SIZE)); setPage(current => Math.min(current, last));
  }, [data]);
  // An email or a refusal to close can lead straight here, before the wallet has been read.
  const { hash } = useLocation(), linked = Boolean(door) && hash === `#${titleId}`;
  // Reading it can take 20 seconds, so someone who expects a wallet, from a link or after an error, is told that it is on its way.
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (error) setFailed(true); }, [error]);
  const hidden = Boolean(door) && (data ? data.status === "closed" : error ? NOT_THEIRS.includes(code) : !linked && !failed);
  useEffect(() => { if (linked && !hidden) document.getElementById(titleId)?.focus(); }, [linked, hidden, titleId]);
  if (hidden) return null;
  const heading = <h2 id={titleId} tabIndex={-1} className="!mb-0 rounded-sm text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{title}</h2>;
  // Laid out like the open wallet below, so the heading stays the same element and keeps the focus when the wallet arrives.
  if (!data) return door ? <section aria-labelledby={titleId} className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-3">{heading}</div></div>
    {error ? <div role="alert" className="space-y-3 text-sm"><p className="text-destructive">The payroll wallet could not be loaded. {error}</p><Button size="sm" variant="outline" onClick={() => { document.getElementById(titleId)?.focus(); reload(); }}>Try again</Button></div>
      : <p role="status" className="text-sm text-muted-foreground">Loading the wallet…</p>}</section>
    : <ServerDataState embedded title={title} error={error} onRetry={reload} />;
  const { account, spending, transactions, deposit_charge: { rate_bp, cap_minor } } = data, frozen = data.status === "frozen", closed = data.status === "closed";
  const arrives = (sent: number) => naira(sent - Math.min(Math.round((sent * rate_bp) / 10000), cap_minor));
  const [small, large] = [2000000, 25000000];
  return <section aria-labelledby={titleId} aria-busy={loading} className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">{heading}<Badge variant="outline" className={frozen ? amber : closed ? "text-muted-foreground" : "border-emerald-600/40 text-emerald-700"}>{frozen ? "Frozen" : closed ? "Closed" : "Open"}</Badge></div>
      <Button size="sm" variant="outline" aria-disabled={loading} onClick={() => { if (!loading) reload(); }}><RefreshCw aria-hidden="true" className={loading ? "motion-safe:animate-spin" : ""} />{loading ? "Checking…" : "Check for new money"}</Button>
    </div>
    <span role="status" className="sr-only">{loading ? "Loading the wallet…" : ""}</span>
    {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{error} What you see is from before.</p><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}
    {frozen && <div role="status" className={amberBox}><p className="font-semibold">STECHAD has frozen this wallet{data.frozen_at ? ` since ${date(data.frozen_at)}` : ""}</p><p>Nobody can be paid from it and nothing can be withdrawn for now. The money in it is still yours, and money you send still arrives. Contact STECHAD support to find out what to do next.</p></div>}
    {closed && <p role="status" className={amberBox}>This wallet is closed. Don't send money to it. Contact STECHAD support if you need a new one.</p>}
    {status && !status.enabled ? <p className="text-sm text-muted-foreground">STECHAD has turned payroll off for everyone, so nobody is paid from this wallet now. The money stays yours, and you can withdraw it.</p>
      : status && !status.included && <p className="text-sm text-muted-foreground">Your plan no longer includes payroll, so nobody can be paid from this wallet now. The money stays yours, and you can withdraw it. An organization owner or administrator can change the plan in <Link className="text-primary underline" to="/organization/billing">Billing</Link>.</p>}
    <div className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
      <section aria-labelledby="wallet-balance" className="space-y-3 bg-background p-4 md:p-6">
        <h3 id="wallet-balance" className="text-sm text-muted-foreground">Balance</h3>
        {data.balance_minor === null ? <div className="space-y-1"><p className="text-xl font-semibold">Not available right now</p><p className="text-sm text-muted-foreground">We couldn't reach FairsurePay. Your money is safe, and the rest of this page shows what we last knew.</p></div>
          : <p className="break-words text-3xl font-semibold tabular-nums">{money(data.balance_minor)}</p>}
        {spending.explanation && <p className={spending.restricted ? amberBox : "max-w-prose text-sm text-muted-foreground"}>{spending.explanation}</p>}
      </section>
      {!closed && <section aria-labelledby="wallet-account" className="space-y-4 bg-background p-4 md:p-6">
        <h3 id="wallet-account" className="text-sm text-muted-foreground">Send money to this account</h3>
        <dl className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2"><div><dt className="text-xs text-muted-foreground">Account number</dt><dd className="font-mono text-xl font-semibold tabular-nums">{account.account_number}</dd></div><CopyButton value={account.account_number} label="account number" /></div>
          {account.bank_name && <div className="flex flex-wrap items-end justify-between gap-2"><div className="min-w-0"><dt className="text-xs text-muted-foreground">Bank</dt><dd className="break-words font-medium">{account.bank_name}</dd></div><CopyButton value={account.bank_name} label="bank name" /></div>}
        </dl>
        <p className="max-w-prose text-sm text-muted-foreground">FairsurePay keeps about {rate_bp / 100}% of what you send, at most {naira(cap_minor)} each time. If you send {naira(small)}, about {arrives(small)} arrives. If you send {naira(large)}, about {arrives(large)} arrives.</p>
      </section>}
    </div>
    {!closed && <Withdrawals path={door ? `${door}/withdrawals` : "payroll/withdrawals"} account={data.withdrawal_account} canAsk={!frozen && Boolean(door || status?.can_prepare)} onSettled={() => void remote.refresh()} />}
    <section aria-labelledby="wallet-history" className="space-y-3">
      <h3 id="wallet-history" className="font-semibold">Money in and out</h3>
      <div className={loading ? "opacity-60" : ""}>{!transactions ? <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground"><p>We couldn't read this list from FairsurePay just now.</p><Button size="sm" variant="outline" aria-disabled={loading} onClick={() => { if (!loading) reload(); }}>Try again</Button></div>
        : !transactions.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{loading ? "Loading…" : closed ? "Nothing went in or out of this wallet." : "Nothing yet. Money you send shows here once it arrives."}</p> : <>
          <ul aria-label="Money in and out" className="divide-y rounded-lg border md:hidden">{transactions.map(row => <li key={row.id} className="space-y-2 p-4 text-sm">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><What row={row} /></div><p className={`shrink-0 font-medium tabular-nums ${row.status === "failed" ? "text-muted-foreground line-through" : ""}`}>{signed(row)}</p></div>
            <p className="text-xs text-muted-foreground">{when(row)}</p>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs"><div className="flex gap-1.5"><dt className="text-muted-foreground">Charge</dt><dd className="tabular-nums">{row.charge_minor === null ? "Not known" : money(row.charge_minor)}</dd></div>{row.balance_after_minor !== null && <div className="flex gap-1.5"><dt className="text-muted-foreground">Balance after</dt><dd className="tabular-nums">{money(row.balance_after_minor)}</dd></div>}</dl>
          </li>)}</ul>
          <div className="hidden rounded-lg border md:block"><Table aria-label="Money in and out"><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>What</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Charge</TableHead><TableHead className="text-right">Balance after</TableHead></TableRow></TableHeader>
            <TableBody>{transactions.map(row => <TableRow key={row.id}><TableCell className="whitespace-nowrap">{when(row)}</TableCell><TableCell><What row={row} /></TableCell><TableCell className={`whitespace-nowrap text-right font-medium tabular-nums ${row.status === "failed" ? "text-muted-foreground line-through" : ""}`}>{signed(row)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{row.charge_minor === null ? "Not known" : money(row.charge_minor)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{row.balance_after_minor === null ? "Not known" : money(row.balance_after_minor)}</TableCell></TableRow>)}</TableBody></Table></div>
        </>}</div>
      {total > PAGE_SIZE && <RecordPagination page={page} onChange={setPage} pagination={{ currentPage: page, totalPages: Math.ceil(total / PAGE_SIZE), totalItems: total }} />}
    </section>
  </section>;
}
