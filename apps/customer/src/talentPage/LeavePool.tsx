import { useState } from "react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@stechad/ui/alert-dialog";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../hooks/useAuthContext";

export type PoolOrganization = { organization_id: string; name: string; slug: string; status?: "active" | "deactivated"; deactivated_at?: string | null; talent_pool?: { status: "pending" | "approved" | "declined"; can_leave?: boolean } | null };

// Talent whose only role in an organization is talent can leave its pool. Their CV is deleted;
// applications they sent stay with the organization, and they can join again from its page.
export function LeavePoolButton({ organization, variant = "outline" }: { organization: PoolOrganization; variant?: "outline" | "ghost" }) {
  const { activeOrganizationId, selectOrganization } = useAuthContext();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const leave = async () => {
    setBusy(true); setError("");
    try {
      await apiService.post(`organizations/${organization.organization_id}/talent-pool/leave`, {});
      setOpen(false);
      // Reload the session so the organization disappears; leaving the selected one clears the selection.
      await selectOrganization(activeOrganizationId === organization.organization_id ? null : activeOrganizationId);
    } catch (cause) { setError(getErrorMessage(cause, "Could not leave the talent pool. Try again.")); }
    finally { setBusy(false); }
  };
  return <>
    <Button type="button" variant={variant} onClick={() => { setError(""); setOpen(true); }}>Leave {organization.name}'s talent pool</Button>
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave {organization.name}'s talent pool?</AlertDialogTitle>
          <AlertDialogDescription>{organization.name} will no longer see your profile, and your CV is deleted from their records. Applications you've already sent stay with them. You can join again later from their talent page.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          {/* Kept open until the request ends, so an error can be read. */}
          <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void leave(); }}>{busy ? "Leaving…" : "Leave talent pool"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}

// Account settings: the talent pools this person can leave.
export function TalentPoolsCard() {
  const { organizations } = useAuthContext();
  const pools = ((organizations || []) as PoolOrganization[]).filter((org) => org.talent_pool?.can_leave);
  if (!pools.length) return null;
  return <Card>
    <CardHeader><CardTitle>Talent pools</CardTitle></CardHeader>
    <CardContent className="space-y-3">
      <p className="text-sm text-text-muted">Organizations whose talent pool you're in. Leaving deletes your CV from their records.</p>
      <ul className="space-y-3">{pools.map((org) => <li key={org.organization_id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
        <div><p className="font-medium">{org.name}</p><p className="text-xs text-text-muted">{org.talent_pool?.status === "pending" ? "Waiting for approval" : org.talent_pool?.status === "declined" ? "Not added" : "In the talent pool"}</p></div>
        <LeavePoolButton organization={org} />
      </li>)}</ul>
    </CardContent>
  </Card>;
}
