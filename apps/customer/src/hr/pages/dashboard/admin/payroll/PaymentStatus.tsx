import { Badge } from "@stechad/ui/badge";
import { date, money } from "@stechad/platform-client/contracts/billing";
import type { Payment, Payslip } from "./types";

// "sending" has no clear answer yet, so it doesn't say that money is moving. Otherwise the same words as the payroll's own status.
const labels: Record<Payment["status"], [string, string]> = {
  queued: ["Not sent yet", "text-muted-foreground"], sending: ["Not confirmed yet", "border-amber-600/40 text-amber-700"], pending: ["Being paid", "border-amber-600/40 text-amber-700"],
  succeeded: ["Paid", "border-emerald-600/40 text-emerald-700"], failed: ["Failed", "border-red-600/40 text-red-700"],
};
// What became of one person's transfer from the wallet. `again`: they are in a Pay again that waits for approval.
export default function PaymentStatus({ payslip: { payment, paid_outside }, again }: { payslip: Payslip; again?: boolean }) {
  if (!payment) return <span className="text-sm text-muted-foreground">{paid_outside ? "Not from the wallet" : "Nothing to send"}</span>;
  const { attempt, fee_minor, failure_reason, sent_at, settled_at } = payment;
  // Back in the queue after a try without a clear answer: it may have gone out.
  const status = payment.status === "queued" && sent_at ? "sending" : payment.status, [label, tone] = labels[status];
  const facts = [settled_at ? date(settled_at) : sent_at && `${status === "sending" ? "Tried" : "Sent"} ${date(sent_at)}`, status === "succeeded" && fee_minor !== null && `${money(fee_minor)} fee`, attempt > 1 && `Attempt ${attempt}`].filter(Boolean).join(" · ");
  return <div className="min-w-0 space-y-1 text-xs"><Badge variant="outline" className={`whitespace-nowrap ${tone}`}>{label}</Badge>
    {failure_reason && <p className="max-w-prose break-words text-sm">{failure_reason}</p>}
    {facts && <p className="tabular-nums text-muted-foreground">{facts}</p>}
    {again && <p>Paying them again, into the account shown, waits for approval.</p>}</div>;
}
