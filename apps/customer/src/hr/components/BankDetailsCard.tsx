import { useState } from "react";
import { Landmark } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date } from "@stechad/platform-client/contracts/billing";
import { useRemoteData } from "../../hooks/useRemoteData";
import { usePayroll } from "../hooks/usePayroll";
import BankAccountForm from "./BankAccountForm";

type Account = { bank_code: string; bank_name: string; account_number: string; account_name: string; requested_at: string };
type BankDetails = { active: Account | null; pending: Account | null };
const Details = ({ account }: { account: Account }) => <><p className="font-medium">{account.bank_name}</p><p className="font-mono text-sm tabular-nums">{account.account_number}</p><p className="break-words text-sm">{account.account_name}</p></>;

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
  const first = !details?.active;
  const save = async (account: { bank_code: string; account_number: string }) => {
    const response = await api.putNoId("payroll/me/bank-account", account);
    notify.success(first ? "Bank details saved." : "Change sent to HR for approval."); setSaved(response.data); close();
  };
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Landmark aria-hidden="true" className="h-5 w-5" />Bank details</CardTitle><p className="text-sm text-muted-foreground">Where your pay goes. Only you and the people who run payroll can see this.</p></CardHeader><CardContent className="space-y-4">
    {!details ? remote.error ? <div role="alert" className="space-y-3 text-sm"><p>Could not load your bank details. {remote.error}</p><Button type="button" size="sm" variant="outline" onClick={remote.reload}>Try again</Button></div> : <p role="status" className="text-sm text-muted-foreground">Loading your bank details…</p> : <>
      {details.active && <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{details.pending ? "Paid now" : "Your pay goes to"}</p><Details account={details.active} /></div>}
      {details.pending && <div role="status" className="rounded-lg border border-amber-600/40 bg-amber-50 p-3"><p className="text-xs font-medium text-amber-800">Waiting for HR to approve</p><Details account={details.pending} /><p className="mt-2 text-sm">Asked {date(details.pending.requested_at)}. We email you when HR decides.{!off && " A new request replaces this one."}</p></div>}
      {off ? <p className="text-sm text-muted-foreground">Payroll is off, so you can't change this now.</p> : first || editing ? <BankAccountForm choose="Choose your bank" action={first ? "Save bank details" : "Send for approval"} autoFocus={!first} onSave={save} onCancel={first ? undefined : close}
          note={first ? "Save only if this is your name. Your pay goes to this account." : "Save only if this is your name. HR checks the change first, and your current account is paid until then."} />
        : <Button type="button" variant="outline" autoFocus={closed} onClick={() => setEditing(true)}>{details.pending ? "Ask for a different account" : "Change bank details"}</Button>}
    </>}
  </CardContent></Card>;
}
