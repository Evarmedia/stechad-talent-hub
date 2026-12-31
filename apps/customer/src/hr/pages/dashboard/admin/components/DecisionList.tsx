import { useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Skeleton } from "@stechad/ui/skeleton";
import { cn } from "@stechad/ui/lib/utils";
import ReviewActionDialog from "../../../../components/ReviewActionDialog";
import { useAuthContext } from "../../../../../hooks/useAuthContext";
import { approvalDestination } from "../../../../lib/permissions";
import { approvalLabel, type Approval, type useApprovals } from "../../../../hooks/useApprovals";
import { requestText, typeName } from "../overview";
import { Initials, LoadError, More, Status } from "./overviewParts";

const SHOWN = 7;

// This person's queue, short enough for the dashboard, with every decision made in place. Buttons wait for the reload after a
// decision, so a request that was just decided can't be decided again.
export default function DecisionList({ approvals: { items, loading, error, reload, review, dialog } }: { approvals: ReturnType<typeof useApprovals> }) {
  const { user } = useAuthContext(), [filter, setFilter] = useState<"all" | Approval["type"]>("all");
  const of = (type: typeof filter) => (items || []).filter((item) => type === "all" || item.type === type);
  const shown = of(filter);
  return <section aria-labelledby="decisions" className="rounded-lg border bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
      <h2 id="decisions" className="text-base font-semibold">Needs your decision</h2>
      {items && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">{(["all", "leave", "expense", "invoice"] as const).map((type) =>
        <button key={type} type="button" aria-pressed={filter === type} onClick={() => setFilter(type)} className={cn("rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", filter === type ? "border-primary bg-primary text-white" : "hover:bg-muted")}>
          {type === "all" ? "All" : typeName[type]} <span className="tabular-nums opacity-75">{of(type).length}</span>
        </button>)}</div>}
    </div>
    {error ? <div className="p-5"><LoadError message={error} onRetry={reload} /></div>
      : !items ? <div role="status" className="space-y-3 p-5"><span className="sr-only">Loading requests…</span><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
      : !shown.length ? <p className="px-5 py-10 text-center text-sm text-text-muted">Nothing is waiting for you{filter !== "all" && " here"}.</p>
      : <ul className="divide-y">{shown.slice(0, SHOWN).map((item) => <li key={`${item.type}-${item.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
        <Initials name={item.owner} />
        <div className="min-w-48 flex-1">
          <p className="font-medium">{item.owner} <span className="font-normal text-text-muted">· {typeName[item.type]}</span></p>
          <p className="mt-0.5 text-sm text-text-muted">{requestText(item)}{item.receipt_url && <> · <a href={item.receipt_url} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">View receipt</a></>}</p>
          {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-text-muted">{item.description}</p>}
        </div>
        {item.status !== "Pending" && <Status tone="amber">{item.status}</Status>}
        {/* Turning a request down comes first, so the last button always moves it forward. */}
        <div className="flex flex-wrap gap-2">{[...item.actions].reverse().map((action) => {
          const refuse = action === "rejected" || action === "disputed", Icon = refuse ? X : Check;
          return <Button key={action} size="sm" variant="outline" disabled={loading} className={refuse ? "" : "border-primary/40 text-primary hover:bg-primary-light"} onClick={() => review(item, action)} aria-label={`${approvalLabel(action, item)}: ${item.owner}, ${requestText(item)}`}><Icon aria-hidden />{approvalLabel(action, item)}</Button>;
        })}</div>
      </li>)}</ul>}
    {!error && shown.length > SHOWN && <div className="border-t px-5 py-3"><More to={approvalDestination(user)}>All requests</More></div>}
    <ReviewActionDialog {...dialog} />
  </section>;
}
