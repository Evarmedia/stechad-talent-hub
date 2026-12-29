import { useEffect, useMemo, useRef, useState } from "react";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useRemoteData } from "../../hooks/useRemoteData";
import { approvalPermission, approvalPermissions, can } from "../lib/permissions";
import { onWorkforceChange } from "../lib/workforceChanged";

export type Approval = {
  id: string; type: "leave" | "expense" | "invoice"; owner: string; status: string; actions: string[];
  item: string; // the request in one line; `title` with its dates or amount is the same in parts
  title: string; start_date?: string; end_date?: string; amount?: number; currency?: string;
  description?: string | null; receipt_url?: string | null;
};
const labels: Record<string, string> = { approved: "Approve", rejected: "Reject", disputed: "Dispute", receipt_verified: "Verify receipt", accounts_approved: "Accounts approve" };
export const approvalLabel = (action: string) => labels[action] || action.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

// Requests waiting for this person, with only the decisions their permissions allow. `items` is null until they are first loaded.
// `review` opens the confirmation; render <ReviewActionDialog {...dialog} /> once on the page.
export function useApprovals() {
  const { toast } = useToast();
  const { user } = useAuthContext();
  const scope = approvalPermissions.filter((permission) => can(user, permission)).join(",");
  const { data, loading, error, reload } = useRemoteData<Approval[]>(scope ? "staff/approvals" : null);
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
      setOpen(null); reload();
    } catch (cause) { toast({ title: "Could not update approval", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return {
    canReview: Boolean(scope), items, loading, error, reload, review,
    dialog: { open: Boolean(open), action: open?.action || "", requestLabel: open ? `${open.item.owner}: ${open.item.item}` : "", notes, busy, onNotesChange: setNotes, onOpenChange: (next: boolean) => { if (!next) setOpen(null); }, onConfirm: confirm },
  };
}
