import { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Label } from "@stechad/ui/label";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../hooks/useRemoteData";
import { usePayroll } from "../hooks/usePayroll";
import TextField from "./TextField";

type Account = { bank_code: string; bank_name: string; account_number: string; account_name: string; requested_at: string };
type BankDetails = { active: Account | null; pending: Account | null };
const Details = ({ account }: { account: Account }) => <><p className="font-medium">{account.bank_name}</p><p className="font-mono text-sm tabular-nums">{account.account_number}</p><p className="break-words text-sm">{account.account_name}</p></>;

function BankForm({ first, onSaved, onCancel }: { first: boolean; onSaved: (details: BankDetails) => void; onCancel?: () => void }) {
  const banks = useRemoteData<{ code: string; name: string }[]>("payroll/banks");
  const [bank, setBank] = useState(""), [number, setNumber] = useState("");
  const [found, setFound] = useState(""), [lookup, setLookup] = useState(""), [again, setAgain] = useState(0);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const complete = Boolean(bank) && number.length === 10;
  // The name appears as soon as the bank and ten digits are in, so a wrong digit is caught before saving.
  useEffect(() => {
    setFound(""); setLookup(""); setFailed("");
    if (!complete) return;
    let current = true;
    // A short wait, because lookups are limited to 10 a minute and arrow keys step through every bank.
    const timer = setTimeout(() => void api.post("payroll/bank-lookup", { bank_code: bank, account_number: number })
      .then(response => { if (current) setFound(response.data.account_name); })
      .catch(cause => { if (current) setLookup(getErrorMessage(cause)); }), 400);
    return () => { current = false; clearTimeout(timer); };
  }, [complete, bank, number, again]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !found) return;
    setBusy(true); setFailed("");
    try { const response = await api.putNoId("payroll/me/bank-account", { bank_code: bank, account_number: number }); notify.success(first ? "Bank details saved." : "Change sent to HR for approval."); onSaved(response.data); }
    catch (cause) { setFailed(getErrorMessage(cause)); setBusy(false); }
  };
  if (banks.error) return <div role="alert" className="space-y-3 text-sm"><p>Could not load the list of banks. {banks.error}</p><Button type="button" size="sm" variant="outline" onClick={banks.reload}>Try again</Button></div>;
  return <form noValidate onSubmit={event => void save(event)} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5"><Label htmlFor="bank-code">Bank</Label><select id="bank-code" className="h-10 w-full px-3 text-sm" autoFocus={!first} disabled={busy} value={bank} onChange={event => setBank(event.target.value)}><option value="">{banks.data ? "Choose your bank" : "Loading banks…"}</option>{banks.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div>
      <TextField id="bank-number" label="Account number" hint={`${number.length} of 10 digits`} inputMode="numeric" autoComplete="off" className="font-mono tabular-nums" disabled={busy} value={number} onChange={event => setNumber(event.target.value.replace(/\D/g, "").slice(0, 10))} />
    </div>
    <div aria-live="polite" className="min-h-6 text-sm">
      {found ? <p>Account name: <span className="font-semibold">{found}</span></p> : lookup ? <p className="text-destructive">{lookup} <Button type="button" variant="link" className="h-auto border-0 bg-transparent p-0 underline" onClick={() => setAgain(value => value + 1)}>Check again</Button></p> : complete ? <p className="text-muted-foreground">Checking the account name…</p> : <p className="text-muted-foreground">The account name appears here once both are filled in.</p>}
    </div>
    {found && <p className="text-xs text-muted-foreground">{first ? "Save only if this is your name. Your pay goes to this account." : "Save only if this is your name. HR checks the change first, and your current account is paid until then."}</p>}
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={!found || busy} aria-busy={busy}>{busy ? "Saving…" : first ? "Save bank details" : "Send for approval"}</Button>{onCancel && <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>}</div>
  </form>;
}

// The person's own bank account for payroll, on their profile page. A saved account stays visible when payroll is off or
// leaves the plan. Nobody is asked for one then, and it can't be changed while payroll is off.
export default function BankDetailsCard() {
  const { data: status } = usePayroll();
  const shown = Boolean(status?.is_payee), off = !status?.enabled;
  const remote = useRemoteData<BankDetails>(shown ? "payroll/me/bank-account" : null);
  const [saved, setSaved] = useState<BankDetails | null>(null), [editing, setEditing] = useState(false), [closed, setClosed] = useState(false);
  const details = saved || remote.data;
  if (!shown || ((off || !status?.included) && !details?.active)) return null;
  // The button comes back with focus, so keyboard users stay where they were.
  const close = () => { setEditing(false); setClosed(true); };
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Landmark aria-hidden="true" className="h-5 w-5" />Bank details</CardTitle><p className="text-sm text-muted-foreground">Where your pay goes. Only you and the people who run payroll can see this.</p></CardHeader><CardContent className="space-y-4">
    {!details ? remote.error ? <div role="alert" className="space-y-3 text-sm"><p>Could not load your bank details. {remote.error}</p><Button type="button" size="sm" variant="outline" onClick={remote.reload}>Try again</Button></div> : <p role="status" className="text-sm text-muted-foreground">Loading your bank details…</p> : <>
      {details.active && <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{details.pending ? "Paid now" : "Your pay goes to"}</p><Details account={details.active} /></div>}
      {details.pending && <div role="status" className="rounded-lg border border-amber-600/40 bg-amber-50 p-3"><p className="text-xs font-medium text-amber-800">Waiting for HR to approve</p><Details account={details.pending} /><p className="mt-2 text-sm">Asked {date(details.pending.requested_at)}. We email you when HR decides.{!off && " A new request replaces this one."}</p></div>}
      {off ? <p className="text-sm text-muted-foreground">Payroll is off, so you can't change this now.</p> : !details.active || editing ? <BankForm first={!details.active} onCancel={details.active ? close : undefined} onSaved={next => { setSaved(next); close(); }} />
        : <Button type="button" variant="outline" autoFocus={closed} onClick={() => setEditing(true)}>{details.pending ? "Ask for a different account" : "Change bank details"}</Button>}
    </>}
  </CardContent></Card>;
}
