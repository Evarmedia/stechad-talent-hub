import { Badge } from "@stechad/ui/badge";
import type { PayrollRun, RunStatus } from "./types";

const amber = "border-amber-600/40 text-amber-700", green = "border-emerald-600/40 text-emerald-700", quiet = "text-muted-foreground";
const labels: Record<RunStatus, [string, string]> = {
  draft: ["Draft", ""], submitted: ["Waiting for approval", amber], paying: ["Being paid", amber],
  paid: ["Paid", green], part_paid: ["Partly paid", amber], cancelled: ["Cancelled", quiet],
};
export default function RunBadge({ run: { status, hold } }: { run: Pick<PayrollRun, "status" | "hold"> }) {
  const [label, tone] = hold && hold.code !== "unconfirmed" ? ["On hold", amber] : labels[status]; // `unconfirmed` stops nothing
  return <Badge variant="outline" className={`whitespace-nowrap ${tone}`}>{label}</Badge>;
}
