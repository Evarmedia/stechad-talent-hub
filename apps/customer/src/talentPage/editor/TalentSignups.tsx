import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { FileText } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@stechad/ui/alert-dialog";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../hooks/useAuthContext";
import { canEditTalentPage, useOptionalConsole } from "../../workspace/console";
import TalentPageNav from "./TalentPageNav";
import { signupApi, type Signup, type SignupCounts, type SignupStatus } from "./model";

const TABS: { status: SignupStatus; label: string; empty: string }[] = [
  { status: "pending", label: "Waiting", empty: "No one is waiting. When approval is on, people who join from your talent page wait here." },
  { status: "approved", label: "In your pool", empty: "No one is in your talent pool yet." },
  { status: "declined", label: "Declined", empty: "You haven't declined anyone." },
];
const VIA: Record<Signup["joined_via"], string> = { talent_page: "Talent page", invitation: "Invitation", legacy: "Joined before talent pages" };
const day = (value: string | null) => (value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

function Row({ signup, busy, onCv, onApprove, onDecline }: { signup: Signup; busy: boolean; onCv: () => void; onApprove: () => void; onDecline: () => void }) {
  const name = signup.name || signup.email || "Someone";
  const place = [signup.city, signup.country].filter(Boolean).join(", ");
  return <li className="flex flex-wrap items-start gap-4 border-b border-border py-4 last:border-0">
    <div className="min-w-0 flex-1 space-y-1">
      <p className="font-semibold">{name}</p>
      <p className="text-sm text-text-muted">{[signup.email !== name ? signup.email : null, signup.skill, place].filter(Boolean).join(" · ")}</p>
      {signup.interested_job && <p className="text-sm">Came for <span className="font-medium">{signup.interested_job.title}</span></p>}
      <p className="text-xs text-text-muted">Joined {day(signup.joined_at)} · {VIA[signup.joined_via]}{signup.decided_by && signup.status !== "pending" ? ` · ${signup.status === "approved" ? "Approved" : "Declined"} by ${signup.decided_by} on ${day(signup.decided_at)}` : ""}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {signup.has_cv && <Button type="button" variant="ghost" size="sm" onClick={onCv}><FileText className="mr-1 h-4 w-4" aria-hidden />View CV<span className="sr-only"> of {name} (opens in a new tab)</span></Button>}
      {signup.status === "pending" && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onDecline}>Decline<span className="sr-only"> {name}</span></Button>}
      {signup.status !== "approved" && <Button type="button" size="sm" disabled={busy} onClick={onApprove}>Approve<span className="sr-only"> {name}</span></Button>}
    </div>
  </li>;
}

function Signups({ organizationId }: { organizationId: string }) {
  const setPending = useOptionalConsole()?.setPendingSignups;
  const [status, setStatus] = useState<SignupStatus>("pending");
  const [rows, setRows] = useState<Signup[] | null>(null);
  const [counts, setCounts] = useState<SignupCounts | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [declining, setDeclining] = useState<Signup | null>(null);

  const load = useCallback(async (offset = 0) => {
    setError("");
    try {
      const page = await signupApi.list(organizationId, status, offset);
      setRows((current) => (offset ? [...(current || []), ...page.signups] : page.signups));
      setCounts(page.counts); setNext(page.next_offset); setPending?.(page.counts.pending);
    } catch (cause) { setError(getErrorMessage(cause, "Could not load sign-ups.")); }
  }, [organizationId, status, setPending]);
  useEffect(() => { setRows(null); void load(); }, [load]);
  useEffect(() => { document.title = "Talent pool sign-ups | STECHAD"; }, []);

  const decide = async (signup: Signup, decision: "approve" | "decline") => {
    setBusy(signup.talent_id); setError(""); setNotice("");
    try {
      const result = await signupApi.decide(organizationId, signup.talent_id, decision);
      setRows((current) => current?.filter((row) => row.talent_id !== signup.talent_id) || null);
      setCounts(result.counts); setPending?.(result.counts.pending);
      const name = signup.name || signup.email || "They";
      setNotice(decision === "approve" ? `${name} is in your talent pool. We've let them know.` : `${name} was declined. We've emailed them and deleted their CV.`);
    } catch (cause) { setError(getErrorMessage(cause, "Could not save the decision.")); }
    finally { setBusy(""); }
  };
  // The CV link is signed for a few minutes, so it is fetched on click; the tab opens first so browsers allow it.
  const openCv = async (signup: Signup) => {
    const tab = window.open("", "_blank");
    try { const url = await signupApi.cv(organizationId, signup.talent_id); if (tab) { tab.opener = null; tab.location.href = url; } else window.location.assign(url); }
    catch (cause) { tab?.close(); setError(getErrorMessage(cause, "Could not open the CV.")); }
  };

  const tile = (label: string, value: number | undefined) => <div className="rounded-lg border border-border bg-background p-4"><p className="text-sm text-text-muted">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value ?? "–"}</p></div>;
  const current = TABS.find((tab) => tab.status === status)!;
  return <main id="workspace-main" tabIndex={-1} className="flex min-h-[calc(100svh-var(--workspace-header-height,86px))] flex-col">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3">
      <div className="flex flex-wrap items-center gap-3"><h1 className="text-lg font-semibold">Talent page</h1><TalentPageNav /></div>
    </header>
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
      <section aria-label="Sign-up counts" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tile("Waiting for approval", counts?.pending)}{tile("In your pool", counts?.approved)}{tile("Declined", counts?.declined)}{tile("Joined in the last 30 days", counts?.joined_last_30_days)}
      </section>
      <div role="group" aria-label="Show sign-ups" className="flex flex-wrap gap-1">
        {TABS.map((tab) => <button key={tab.status} type="button" aria-pressed={status === tab.status} onClick={() => { setNotice(""); setStatus(tab.status); }} className={`rounded-md border px-3 py-1.5 text-sm ${status === tab.status ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border bg-background text-text-muted hover:bg-muted"}`}>
          {tab.label}{counts ? ` (${counts[tab.status]})` : ""}</button>)}
      </div>
      {(error || notice) && <p role={error ? "alert" : "status"} className={`rounded-md border px-3 py-2 text-sm ${error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{error || notice}</p>}
      <section aria-label={current.label} className="rounded-lg border border-border bg-background px-4">
        {rows === null ? <p role="status" className="py-6 text-sm text-text-muted">Loading sign-ups…</p>
          : rows.length === 0 ? <p className="py-6 text-sm text-text-muted">{current.empty}</p>
          : <ul>{rows.map((signup) => <Row key={signup.talent_id} signup={signup} busy={busy === signup.talent_id} onCv={() => void openCv(signup)} onApprove={() => void decide(signup, "approve")} onDecline={() => setDeclining(signup)} />)}</ul>}
      </section>
      {next !== null && <Button type="button" variant="outline" onClick={() => void load(next)}>Show more</Button>}
    </div>
    <AlertDialog open={Boolean(declining)} onOpenChange={(open) => { if (!open) setDeclining(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Decline {declining?.name || declining?.email || "this person"}?</AlertDialogTitle>
          <AlertDialogDescription>We'll email them that you've decided not to add them at this time, and delete their CV. They can't sign up again, but you can still approve them later from Declined.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { const row = declining; setDeclining(null); if (row) void decide(row, "decline"); }}>Decline</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}

// The same people who edit the page decide on its sign-ups.
export default function TalentSignups() {
  const { activeOrganizationId, organizations, features, user } = useAuthContext();
  const role = organizations?.find((row: { organization_id: string }) => row.organization_id === activeOrganizationId)?.membership_role;
  if (!activeOrganizationId || !canEditTalentPage(features, role, user?.effective_permissions)) return <Navigate to="/workspace" replace />;
  return <Signups key={activeOrganizationId} organizationId={activeOrganizationId} />;
}
