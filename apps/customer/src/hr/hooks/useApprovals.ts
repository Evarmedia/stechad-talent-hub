import { useEffect, useMemo, useRef, useState } from "react";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useRemoteData } from "../../hooks/useRemoteData";
import { approvalPermission, approvalPermissions, can } from "../lib/permissions";
import { announceWorkforceChange, onWorkforceChange } from "../lib/workforceChanged";

export type Approval = {
  id: string; type: "leave" | "expense" | "invoice"; owner: string; status: string; actions: string[];
  item: string; // the request in one line; `title` with its dates or amount is the same in parts
  title: string; start_date?: string; end_date?: string; amount?: number; currency?: string;
  description?: string | null; receipt_url?: string | null; receipt_name?: string | null;
  feedback?: string | null; reviewed_by?: string | null; reviewed_at?: string | null; // why, by whom and when, on a disputed invoice
};
const labels: Record<string, string> = { approved: "Approve", rejected: "Reject", disputed: "Dispute", receipt_verified: "Verify receipt", paid: "Mark as paid" };
// A claim can be sent without a receipt. The name says whether there is one, because the link is also missing when it can't be made.
export const approvalLabel = (action: string, item?: Pick<Approval, "receipt_url" | "receipt_name">) => action === "receipt_verified" && item && !item.receipt_name && !item.receipt_url ? "Verify claim" : labels[action] || action.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

// Requests waiting for this person, with only the decisions their permissions allow. `items` is null until they are first loaded.
// `review` opens the confirmation; render <ReviewActionDialog {...dialog} /> once on the page.
// The other list there is: "staff/approvals/disputed", for people who may approve invoices.
export function useApprovals(source = "staff/approvals", permissions = approvalPermissions) {
  const { toast } = useToast();
  const { user } = useAuthContext();
  const scope = permissions.filter((permission) => can(user, permission)).join(",");
  const { data, loading, error, reload } = useRemoteData<Approval[]>(scope ? source : null);
  const previousScope = useRef(scope);
  useEffect(() => { if (previousScope.current !== scope) { previousScope.current = scope; reload(); } }, [scope, reload]);
  useEffect(() => onWorkforceChange(reload), [reload]);
  const items = useMemo(() => data && data.map((item) => ({ ...item, actions: (item.actions || []).filter((action) => scope.split(",").includes(approvalPermission(item.type, action))) })).filter((item) => item.actions.length), [data, scope]);

  const [open, setOpen] = useState<{ item: Approval; action: string } | null>(null), [notes, setNotes] = useState(""), [busy, setBusy] = useState(false);
  const allowed = open && can(user, approvalPermission(open.item.type, open.action));
  useEffect(() => { if (open && !allowed) setOpen(null); }, [open, allowed]);
  const review = (item: Approval, action: string) => { setNotes(""); setOpen({ item, action }); };
  const confirm = async () => {
    if (!open || !allowed) return;
    setBusy(true);
    try {
      await apiService.put(`staff/approvals/${open.item.type}`, open.item.id, { action: open.action, notes: notes.trim() });
      toast({ title: "Approval updated" });
      setOpen(null); announceWorkforceChange(); // reloads this list and any other on the page
    } catch (cause) { toast({ title: "Could not update approval", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return {
    canReview: Boolean(scope), items, loading, error, reload, review,
    dialog: { open: Boolean(open), action: open?.action || "", actionLabel: approvalLabel(open?.action || "review", open?.item), requestLabel: open ? `${open.item.owner}: ${open.item.item}` : "", notes, busy, onNotesChange: setNotes, onOpenChange: (next: boolean) => { if (!next) setOpen(null); }, onConfirm: confirm },
  };
}
