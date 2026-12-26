import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@stechad/ui/button";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date } from "@stechad/platform-client/contracts/billing";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import type { BankChange } from "./types";

const Account = ({ title, account, strong }: { title: string; account: BankChange["new"] | null; strong?: boolean }) => <div className={`min-w-0 rounded-md border p-3 ${strong ? "border-primary/40" : "bg-muted/50"}`}>
  <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
  {account ? <><p className="mt-1 break-words text-sm font-medium">{account.bank_name}</p><p className="font-mono text-sm tabular-nums">{account.account_number}</p><p className="break-words text-sm">{account.account_name}</p></> : <p className="mt-1 text-sm text-muted-foreground">None</p>}
</div>;

// A changed bank account is how salary fraud starts, so both accounts sit side by side and a person decides.
export default function BankChanges() {
  const { data, loading, error, reload } = useRemoteData<BankChange[]>("payroll/bank-changes");
  const [deciding, setDeciding] = useState<{ change: BankChange; action: "approve" | "reject" } | null>(null);
  const [decided, setDecided] = useState<string[]>([]);
  if (!data || error) return <ServerDataState embedded title="Bank changes" error={error} onRetry={reload} />;
  const decide = async (reason: string) => {
    if (!deciding) return;
    const { change, action } = deciding;
    try { await api.post(`payroll/bank-changes/${encodeURIComponent(change.id)}`, { action, ...(reason ? { reason } : {}) }); }
    // Already decided or replaced: the list is out of date, so refresh it behind the message.
    catch (cause) { if ((cause as { code?: string } | null)?.code === "PAYROLL_BANK_CHANGE_CLOSED") reload(); throw cause; }
    notify.success(action === "approve" ? `${change.name} will be paid into the new account.` : `Change rejected. ${change.name} keeps the current account.`);
    // The card goes at once, so nobody decides it twice, and focus moves to the page heading.
    setDecided(current => [...current, change.id]); reload();
  };
  const waiting = data.filter(change => !decided.includes(change.id));
  return <section aria-labelledby="bank-changes" aria-busy={loading} className="space-y-4">
    <div><h2 id="bank-changes" className="text-lg font-semibold">Bank changes</h2><p className="mt-1 max-w-prose text-sm text-muted-foreground">When someone asks on their profile to be paid into a different account, it waits here. The current account is paid until you approve. Before approving, call them on a number you already know.</p></div>
    {!waiting.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No bank changes are waiting.</p>
      : <ul aria-label="Waiting bank changes" className="grid gap-4 xl:grid-cols-2">{waiting.map(change => <li key={change.id} className="min-w-0 space-y-4 rounded-lg border p-4">
        <div><p className="break-words font-medium">{change.name}</p><p className="break-words text-xs text-muted-foreground">{change.email} · Asked {date(change.requested_at)}</p></div>
        <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"><Account title="Current account" account={change.old} /><ArrowRight aria-hidden="true" size={18} className="mx-auto rotate-90 text-muted-foreground sm:rotate-0" /><Account title="New account" account={change.new} strong /></div>
        {change.can_decide ? <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setDeciding({ change, action: "approve" })}>Approve<span className="sr-only"> the change for {change.name}</span></Button><Button size="sm" variant="outline" onClick={() => setDeciding({ change, action: "reject" })}>Reject<span className="sr-only"> the change for {change.name}</span></Button></div>
          : <p className="text-sm text-muted-foreground">This is your own change, so someone else has to decide it.</p>}
      </li>)}</ul>}
    {deciding && <ReasonDialog key={deciding.change.id} title={deciding.action === "approve" ? "Approve bank change" : "Reject bank change"} requireReason={deciding.action === "reject"} missing={`Enter a reason. We email it to ${deciding.change.name}.`} maxLength={500}
      description={deciding.action === "approve" ? `${deciding.change.name}'s pay will go to ${deciding.change.new.account_name} at ${deciding.change.new.bank_name}, account ${deciding.change.new.account_number}. We email them to say so.` : `${deciding.change.name} keeps being paid into the current account. We email them your reason, so write it for them.`}
      action={deciding.action === "approve" ? "Approve change" : "Reject change"} onConfirm={decide} onClose={() => setDeciding(null)} />}
  </section>;
}
