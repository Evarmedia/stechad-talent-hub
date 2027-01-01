import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@stechad/ui/alert-dialog";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../hooks/useAuthContext";
import { canEditTalentPage } from "../../workspace/console";
import TalentPageNav from "./TalentPageNav";
import { inviteApi, pageApi, splitEmails, type EditorState, type Invite, type InviteLimits, type InviteOutcome } from "./model";

// Sharing the talent page: its link, a QR code for print, and email invites that skip approval.
const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<Invite["status"], { label: string; tone: string }> = {
  pending: { label: "Invited", tone: "bg-primary/10 text-primary" },
  accepted: { label: "Joined", tone: "bg-emerald-50 text-emerald-800" },
  expired: { label: "Expired", tone: "bg-muted text-text-muted" },
  revoked: { label: "Cancelled", tone: "bg-muted text-text-muted" },
};
const SKIPPED: Record<Exclude<InviteOutcome, "sent">, string> = {
  duplicate: "listed twice", invalid: "not an email address", already_invited: "already invited",
  already_in_pool: "already in your talent pool or waiting for approval", already_member: "already a member of your organization",
  declined: "declined earlier; approve them from Sign-ups instead",
};
const card = "space-y-4 rounded-lg border border-border bg-background p-4 md:p-6";

// The qrcode package loads only when this panel opens.
function QrCode({ url, slug }: { url: string; slug: string }) {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    import("qrcode").then((qr) => qr.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" }))
      .then((text) => live && setSvg(text)).catch(() => live && setError("Could not draw the QR code."));
    return () => { live = false; };
  }, [url]);
  const save = (href: string, extension: string) => { const link = document.createElement("a"); link.href = href; link.download = `${slug}-talent-page.${extension}`; link.click(); };
  const png = async () => save(await (await import("qrcode")).toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M" }), "png");
  const vector = () => { const href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); save(href, "svg"); setTimeout(() => URL.revokeObjectURL(href), 1000); };
  return <div className="flex flex-wrap items-center gap-6">
    <div className="h-40 w-40 shrink-0 rounded-md border border-border bg-white p-1">
      {svg ? <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt={`QR code for ${url}`} className="h-full w-full" />
        : <p role={error ? "alert" : "status"} className="p-3 text-xs text-text-muted">{error || "Drawing QR code…"}</p>}
    </div>
    <div className="space-y-2">
      <p className="text-sm text-text-muted">Print it on posters and flyers, or show it at events. Phones open your page when they scan it.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={!svg} onClick={() => void png()}><Download className="mr-1 h-4 w-4" aria-hidden />Download PNG</Button>
        <Button type="button" variant="outline" size="sm" disabled={!svg} onClick={vector}><Download className="mr-1 h-4 w-4" aria-hidden />Download SVG</Button>
      </div>
    </div>
  </div>;
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2500); return () => clearTimeout(timer); }, [copied]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setFailed(false); }
    catch { setFailed(true); }
  };
  return <div className="space-y-2">
    <label htmlFor="tp-share-link" className="text-sm font-medium">Page link</label>
    <div className="flex flex-wrap gap-2">
      <input id="tp-share-link" readOnly value={url} onFocus={(event) => event.target.select()} className="min-h-10 min-w-0 flex-1 rounded-md border border-border bg-muted px-3 text-sm" />
      <Button type="button" onClick={() => void copy()}>{copied ? <Check className="mr-1 h-4 w-4" aria-hidden /> : <Copy className="mr-1 h-4 w-4" aria-hidden />}{copied ? "Copied" : "Copy link"}</Button>
    </div>
    <p role="status" className="text-xs text-text-muted">{failed ? "Your browser blocked copying. Select the link and copy it yourself." : copied ? "Link copied." : "Anyone with the link can see your page and join your talent pool."}</p>
  </div>;
}

type Sent = { sent: number; skipped: { email: string; reason: string }[]; limits: InviteLimits };
function InviteForm({ organizationId, limits, onSent }: { organizationId: string; limits: InviteLimits | null; onSent: (result: Sent) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const emails = splitEmails(text);
  const perSend = limits?.per_send ?? 20;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!emails.length) { setError("Add at least one email address"); return; }
    if (emails.length > perSend) { setError(`You can invite up to ${perSend} people at a time`); return; }
    setBusy(true); setError("");
    try {
      const result = await inviteApi.send(organizationId, emails);
      const skipped = result.results.filter((row) => row.outcome !== "sent").map((row) => ({ email: row.email || "(blank)", reason: SKIPPED[row.outcome as Exclude<InviteOutcome, "sent">] }));
      onSent({ sent: result.results.length - skipped.length, skipped, limits: result.limits });
      setText(skipped.filter((row) => row.reason === SKIPPED.invalid).map((row) => row.email).join("\n"));
    } catch (cause) { setError(getErrorMessage(cause, "Could not send the invites.")); }
    finally { setBusy(false); }
  };
  return <form noValidate onSubmit={submit} className="space-y-3">
    <div>
      <label htmlFor="tp-invite-emails" className="text-sm font-medium">Email addresses</label>
      <textarea id="tp-invite-emails" rows={4} value={text} aria-describedby="tp-invite-help" onChange={(event) => { setText(event.target.value); setError(""); }} placeholder={"ada@example.com, tunde@example.com"} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
      <p id="tp-invite-help" className="mt-1 text-xs text-text-muted">Separate addresses with commas or new lines. {emails.length} of {perSend}{limits ? ` · ${limits.left_today} of ${limits.per_day} left today` : ""}.</p>
    </div>
    {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    <Button type="submit" disabled={busy || limits?.left_today === 0}>{busy ? "Sending…" : emails.length > 1 ? `Send ${emails.length} invites` : "Send invite"}</Button>
  </form>;
}

function Share({ organizationId }: { organizationId: string }) {
  const [page, setPage] = useState<EditorState | null>(null);
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [limits, setLimits] = useState<InviteLimits | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ text: string; skipped: { email: string; reason: string }[] } | null>(null);
  const [busy, setBusy] = useState("");
  const [revoking, setRevoking] = useState<Invite | null>(null);

  const loadInvites = useCallback(async (offset = 0) => {
    try {
      const result = await inviteApi.list(organizationId, offset);
      setInvites((current) => (offset ? [...(current || []), ...result.invites] : result.invites));
      setLimits(result.limits); setNext(result.next_offset);
    } catch (cause) { setError(getErrorMessage(cause, "Could not load your invites.")); }
  }, [organizationId]);
  useEffect(() => {
    document.title = "Share your talent page | STECHAD";
    pageApi.load(organizationId).then(setPage).catch((cause) => setError(getErrorMessage(cause, "Could not load your talent page.")));
    void loadInvites();
  }, [organizationId, loadInvites]);

  const act = async (invite: Invite, action: "resend" | "revoke") => {
    setBusy(invite.invite_id); setError(""); setNotice(null);
    try {
      let updated: Invite;
      if (action === "resend") { const result = await inviteApi.resend(organizationId, invite.invite_id); updated = result.invite; setLimits(result.limits); }
      else updated = (await inviteApi.revoke(organizationId, invite.invite_id)).invite;
      setInvites((current) => current?.map((row) => (row.invite_id === invite.invite_id ? updated : row)) || null);
      setNotice({ text: action === "resend" ? `We sent ${invite.email} a new link. It works for 14 days; the old one no longer does.` : `The invite to ${invite.email} is cancelled. They can still join, but will wait for approval.`, skipped: [] });
    } catch (cause) { setError(getErrorMessage(cause, action === "resend" ? "Could not resend the invite." : "Could not cancel the invite.")); }
    finally { setBusy(""); }
  };

  const url = page ? `${window.location.origin}/talent/${page.organization.slug}` : "";
  return <main id="workspace-main" tabIndex={-1} className="flex flex-col md:min-h-[calc(100svh-var(--workspace-header-height,86px))]">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3">
      <div className="flex flex-wrap items-center gap-3"><h1 className="text-lg font-semibold">Talent page</h1><TalentPageNav /></div>
    </header>
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
      {(error || notice) && <div role={error ? "alert" : "status"} className={`rounded-md border px-3 py-2 text-sm ${error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
        <p>{error || notice?.text}</p>
        {!error && notice?.skipped.length ? <ul className="mt-1 list-disc pl-5 text-text-main">{notice.skipped.map((row, index) => <li key={index}><span className="font-medium">{row.email}</span>: {row.reason}</li>)}</ul> : null}
      </div>}
      {page === null ? (!error && <p role="status" className="text-sm text-text-muted">Loading…</p>)
        : !page.published ? <section className={card} aria-labelledby="tp-share-unpublished">
          <h2 id="tp-share-unpublished" className="font-semibold">Publish your page to share it</h2>
          <p className="text-sm text-text-muted">Your talent page is offline, so its link, QR code and invites wouldn't work yet.</p>
          <Button asChild><Link to="/organization/talent-page">Go to the page editor</Link></Button>
        </section>
        : <>
          <section className={card} aria-labelledby="tp-share-link-heading">
            <h2 id="tp-share-link-heading" className="font-semibold">Link and QR code</h2>
            <CopyLink url={url} />
            <QrCode url={url} slug={page.organization.slug} />
          </section>
          <section className={card} aria-labelledby="tp-invite-heading">
            <div>
              <h2 id="tp-invite-heading" className="font-semibold">Invite by email</h2>
              <p className="mt-1 text-sm text-text-muted">Each person gets a personal link that works for 14 days. If they join with the address you invited, they're in straight away{page.settings.approval_required ? ", without waiting for approval" : ""}.</p>
            </div>
            <InviteForm organizationId={organizationId} limits={limits} onSent={({ sent, skipped, limits: next }) => {
              setLimits(next); setError("");
              setNotice({ text: sent ? `Sent ${sent} invite${sent === 1 ? "" : "s"}.${skipped.length ? " We skipped:" : ""}` : "No invites were sent. We skipped:", skipped });
              void loadInvites();
            }} />
          </section>
        </>}
      <section aria-labelledby="tp-invites-heading" className="rounded-lg border border-border bg-background">
        <h2 id="tp-invites-heading" className="border-b border-border px-4 py-3 font-semibold">Invites</h2>
        {invites === null ? <p role="status" className="px-4 py-6 text-sm text-text-muted">Loading invites…</p>
          : invites.length === 0 ? <p className="px-4 py-6 text-sm text-text-muted">You haven't invited anyone yet.</p>
          : <ul className="px-4">{invites.map((invite) => <li key={invite.invite_id} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-0">
            <div className="min-w-0 flex-1 basis-64">
              <p className="break-words font-medium sm:truncate">{invite.email}</p>
              <p className="text-xs text-text-muted">{invite.status === "accepted" && invite.responded_at ? `Joined ${day(invite.responded_at)}` : `Sent ${day(invite.sent_at)}${invite.send_count > 1 ? ` (${invite.send_count} times)` : ""}`}{invite.invited_by ? ` · by ${invite.invited_by}` : ""}{invite.status === "pending" ? ` · works until ${day(invite.expires_at)}` : ""}</p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[invite.status].tone}`}>{STATUS[invite.status].label}</span>
            {(invite.status === "pending" || invite.status === "expired") && <div className="flex gap-2">
              {invite.status === "pending" && <Button type="button" variant="ghost" size="sm" disabled={busy === invite.invite_id} onClick={() => setRevoking(invite)}>Cancel<span className="sr-only"> invite to {invite.email}</span></Button>}
              <Button type="button" variant="outline" size="sm" disabled={busy === invite.invite_id || !page?.published || limits?.left_today === 0} onClick={() => void act(invite, "resend")}>Resend<span className="sr-only"> to {invite.email}</span></Button>
            </div>}
          </li>)}</ul>}
      </section>
      {next !== null && <Button type="button" variant="outline" onClick={() => void loadInvites(next)}>Show more</Button>}
    </div>
    <AlertDialog open={Boolean(revoking)} onOpenChange={(open) => { if (!open) setRevoking(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel the invite to {revoking?.email}?</AlertDialogTitle>
          <AlertDialogDescription>Their link stops working. They can still join from your page, but will wait for approval if approval is on.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep invite</AlertDialogCancel><AlertDialogAction onClick={() => { const row = revoking; setRevoking(null); if (row) void act(row, "revoke"); }}>Cancel invite</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}

// The same people who edit the page share it.
export default function TalentShare() {
  const { activeOrganizationId, organizations, features, user } = useAuthContext();
  const role = organizations?.find((row: { organization_id: string }) => row.organization_id === activeOrganizationId)?.membership_role;
  if (!activeOrganizationId || !canEditTalentPage(features, role, user?.effective_permissions)) return <Navigate to="/workspace" replace />;
  return <Share key={activeOrganizationId} organizationId={activeOrganizationId} />;
}
