import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import LoadingScreen from "@stechad/ui/LoadingScreen";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import PasswordInput from "@stechad/ui/PasswordInput";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { googleSignInUrl } from "@stechad/platform-client/identityAuth";
import { useAuthContext } from "../hooks/useAuthContext";
import { emailError, passwordError } from "../lib/authValidation";
import { TERMS_REQUIRED, termsAcceptance } from "../lib/terms";
import { GoogleTermsNote, TermsAgreement } from "../components/TermsAgreement";

// Business sign-up for a product: account → email check → organization → turn on HR.
// Joining with a code ends at a pending request; an owner or admin approves it.
const destination = "/get-started?product=hr";
const slugify = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
type JoinRequest = { request_id: string; status: string; organization?: { name?: string } | null };
type Created = { organization_id: string; name: string; membership_id: string };
// Switching organization remounts this page (OrganizationBoundary), so the step after
// creating an organization lives in the tab, not in component state.
const stepKey = "stechad_get_started";
const readCreated = (userId: string): Created | null => {
  try { const saved = JSON.parse(sessionStorage.getItem(stepKey) || "null"); return saved?.user_id === userId ? saved.created : null; }
  catch { return null; }
};
const saveCreated = (userId: string, created: Created) => sessionStorage.setItem(stepKey, JSON.stringify({ user_id: userId, created }));
const clearCreated = () => sessionStorage.removeItem(stepKey);
// A paid plan chosen on the pricing page (?plan=…&seats=…) rides along through sign-up in this tab,
// so a Google sign-in or a page reload keeps it. Setup ends on Billing with that checkout open.
type ChosenPlan = { plan_id: string; seats: number; name?: string; trial_days?: number };
const planKey = "stechad_get_started_plan";
function capturePlan(search: string): ChosenPlan | null {
  const query = new URLSearchParams(search), id = query.get("plan"), seats = Number(query.get("seats"));
  if (id && /^[0-9a-f-]{36}$/i.test(id) && Number.isInteger(seats) && seats >= 1 && seats <= 100000) {
    sessionStorage.setItem(planKey, JSON.stringify({ plan_id: id, seats }));
    return { plan_id: id, seats };
  }
  try { const saved = JSON.parse(sessionStorage.getItem(planKey) || "null"); return saved?.plan_id ? saved : null; } catch { return null; }
}
const clearPlan = () => sessionStorage.removeItem(planKey);
const checkoutPath = (organizationId: string, plan: ChosenPlan) => `/organization/billing?organization=${encodeURIComponent(organizationId)}&plan=${encodeURIComponent(plan.plan_id)}&seats=${plan.seats}`;
function useChosenPlan() {
  const { search } = useLocation();
  const [plan, setPlan] = useState<ChosenPlan | null>(() => capturePlan(search));
  useEffect(() => {
    if (!plan || plan.name) return;
    // Public plan list, only for the name in the summary; checkout re-prices everything on the server.
    apiService.get("public/billing/plans").then((response) => {
      const found = (response?.data?.plans || []).find((row: { plan_id: string }) => row.plan_id === plan.plan_id);
      if (found) setPlan((current) => current && { ...current, name: found.name, trial_days: found.trial_days });
    }).catch(() => undefined);
  }, [plan]);
  return plan;
}
// Each person gets one free trial. Say so before checkout rather than letting the trial button quietly not appear.
function useTrialUsed() {
  const { user } = useAuthContext();
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (!user?.user_id) { setUsed(false); return; }
    let live = true;
    apiService.get("billing/account").then((response) => { if (live) setUsed(Boolean(response?.data?.trial_used)); }).catch(() => undefined);
    return () => { live = false; };
  }, [user?.user_id]);
  return used;
}
function PlanSummary({ plan }: { plan: ChosenPlan | null }) {
  const trialUsed = useTrialUsed();
  if (!plan) return null;
  const trial = trialUsed && plan.trial_days ? "You've already used your free trial, so this plan starts paid." : "Plans with a free trial let you start it there instead.";
  return <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"><span className="font-semibold">{plan.name || "Your chosen plan"} · {plan.seats} {plan.seats === 1 ? "person" : "people"}.</span> After setup, you confirm the price and pay. {trial}</p>;
}

function Panel({ title, lead, plan, children }: { title: string; lead?: string; plan?: ChosenPlan | null; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [title]);
  return <main className="flex min-h-screen items-start justify-center bg-muted px-4 py-12">
    <section className="w-full max-w-md space-y-5 rounded-lg border border-border bg-background p-6 shadow-smooth" aria-labelledby="get-started-title">
      <div><p className="text-sm font-semibold text-primary">STECHAD HR</p><h1 id="get-started-title" ref={heading} tabIndex={-1} className="mt-1 text-xl font-semibold focus:outline-none">{title}</h1>{lead && <p className="mt-2 text-sm text-text-muted">{lead}</p>}</div>
      <PlanSummary plan={plan ?? null} />
      {children}
    </section>
  </main>;
}
const Alert = ({ message }: { message: string }) => message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null;

function AccountStep({ plan }: { plan: ChosenPlan | null }) {
  const { signup, authLoading } = useAuthContext();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "", confirm_password: "" });
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = !form.first_name.trim() ? "Enter your first name" : emailError(form.email) || passwordError(form.password) || (form.password !== form.confirm_password ? "Passwords do not match" : "");
    if (problem) { setError(problem); return; }
    if (!accepted) { setTermsError(TERMS_REQUIRED); document.getElementById("accept-terms")?.focus(); return; }
    try {
      await signup({ ...form, ...termsAcceptance(), first_name: form.first_name.trim(), last_name: form.last_name.trim(), role: "account" });
      await apiService.post("auth/send-otp", { email: form.email.trim().toLowerCase(), purpose: "email_verification" }).catch(() => undefined);
    } catch (cause) { setError(getErrorMessage(cause, "Could not create your account. Try again.")); }
  };
  const google = async () => { window.location.assign(await googleSignInUrl("/google-auth/account", destination)); };
  return <Panel title="Create your account" lead={plan ? undefined : "HR is free for teams of up to 5 people."} plan={plan}>
    <Button type="button" variant="outline" className="w-full" onClick={() => void google()}>Continue with Google</Button>
    <GoogleTermsNote />
    <p className="text-center text-xs uppercase tracking-wide text-text-muted">or use your email</p>
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="first-name">First name</Label><Input id="first-name" autoComplete="given-name" value={form.first_name} onChange={set("first_name")} /></div>
        <div className="space-y-1"><Label htmlFor="last-name">Last name</Label><Input id="last-name" autoComplete="family-name" value={form.last_name} onChange={set("last_name")} /></div>
      </div>
      <div className="space-y-1"><Label htmlFor="email">Work email</Label><Input id="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} /></div>
      <div className="space-y-1"><Label htmlFor="password">Password</Label><PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={set("password")} /></div>
      <div className="space-y-1"><Label htmlFor="confirm-password">Confirm password</Label><PasswordInput id="confirm-password" revealLabel="confirmation password" autoComplete="new-password" value={form.confirm_password} onChange={set("confirm_password")} /></div>
      <TermsAgreement checked={accepted} error={termsError} disabled={authLoading} onChange={(checked) => { setAccepted(checked); setTermsError(""); }} />
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={authLoading}>{authLoading ? "Creating account…" : "Create account"}</Button>
    </form>
    <p className="text-sm text-text-muted">Already have an account? <Link className="font-semibold text-primary underline" to="/login?product=hr">Sign in</Link></p>
  </Panel>;
}

function VerifyStep({ email, plan }: { email: string; plan: ChosenPlan | null }) {
  const { selectOrganization, logout } = useAuthContext();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setError("Enter the 6-digit code from your email"); return; }
    setBusy(true); setError("");
    try { await apiService.post("auth/verify-email", { email, otp: code.trim() }); await selectOrganization(null); }
    catch (cause) { setError(getErrorMessage(cause, "That code did not work. Check it or send a new one.")); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    setError(""); setNotice("");
    try { await apiService.post("auth/send-otp", { email, purpose: "email_verification" }); setNotice("We sent a new code."); }
    catch (cause) { setError(getErrorMessage(cause, "Could not send a code. Try again shortly.")); }
  };
  return <Panel title="Check your email" lead={`Enter the 6-digit code we sent to ${email}.`} plan={plan}>
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="verification-code">Verification code</Label><Input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => { setError(""); setCode(event.target.value); }} /></div>
      <Alert message={error} />{notice && <p role="status" className="text-sm text-text-muted">{notice}</p>}
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Checking…" : "Verify email"}</Button>
    </form>
    <div className="flex flex-wrap gap-3"><Button type="button" variant="ghost" onClick={() => void resend()}>Send a new code</Button><Button type="button" variant="ghost" onClick={() => void logout()}>Use a different account</Button></div>
  </Panel>;
}

function OrganizationStep({ onCreated, plan }: { onCreated: (created: Created) => void; plan: ChosenPlan | null }) {
  const { organizations, selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  const { search } = useLocation();
  // ?add=1 is set by the in-app links to create or join an organization: open straight on the form.
  const [adding, setAdding] = useState(() => new URLSearchParams(search).get("add") === "1");
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const loadRequests = () => apiService.get("organizations/join-requests").then((response) => setRequests((response?.data?.requests || []).filter((row: JoinRequest) => row.status === "pending"))).catch(() => undefined);
  useEffect(() => { void loadRequests(); }, []);
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const finalSlug = slug || slugify(name);
    if (!name.trim()) { setError("Enter your organization's name"); return; }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) { setError("Use lowercase letters, numbers and single hyphens in the web address"); return; }
    setBusy(true); setError("");
    try {
      const response = await apiService.post("organizations", { name: name.trim(), slug: finalSlug });
      const { organization, membership } = response.data;
      onCreated({ organization_id: organization.organization_id, name: organization.name, membership_id: membership.membership_id });
    } catch (cause) { setError(getErrorMessage(cause, "Could not create the organization. Try another web address.")); }
    finally { setBusy(false); }
  };
  const join = async (event: FormEvent) => {
    event.preventDefault();
    if (code.replace(/[^0-9a-z]/gi, "").length !== 10) { setError("Join codes have 10 letters and numbers, like ABCDE-12345"); return; }
    setBusy(true); setError("");
    try { await apiService.post("organizations/join-requests", { code }); setCode(""); await loadRequests(); }
    catch (cause) { setError(getErrorMessage(cause, "Could not send your request. Check the code.")); }
    finally { setBusy(false); }
  };
  const cancel = async (requestId: string) => {
    try { await apiService.delete("organizations/join-requests", requestId); await loadRequests(); }
    catch (cause) { setError(getErrorMessage(cause)); }
  };
  // Selecting remounts this page, so it happens last, right before leaving for that organization's checkout.
  const buyFor = async (organizationId: string) => { if (!plan) return; setBusy(true); await selectOrganization(organizationId); clearPlan(); navigate(checkoutPath(organizationId, plan)); };
  return <Panel title="Set up your organization" lead="Create one for your company, or join one that already uses STECHAD." plan={plan}>
    {plan && organizations?.length && !adding ? <div className="space-y-2"><h2 className="text-sm font-semibold">Buy this plan for</h2>
      <ul className="space-y-2">{organizations.map((row) => <li key={row.organization_id}><Button type="button" variant="outline" className="w-full justify-between" disabled={busy} onClick={() => void buyFor(row.organization_id)}><span className="truncate">{row.name}</span><span aria-hidden>→</span></Button></li>)}</ul>
    </div> : organizations?.length ? <p className="rounded-md border border-border p-3 text-sm">You already belong to {organizations.length === 1 ? organizations[0].name : `${organizations.length} organizations`}. <Link className="font-semibold text-primary underline" to="/workspace">Go to your workspace</Link></p> : null}
    {organizations?.length && !adding ? <Button type="button" variant="outline" className="w-full" onClick={() => setAdding(true)}>Add another organization</Button> : <>
    <div role="radiogroup" aria-label="How to set up" className="grid grid-cols-2 gap-2">
      {(["create", "join"] as const).map((value) => <Button key={value} type="button" role="radio" aria-checked={mode === value} variant={mode === value ? "default" : "outline"} onClick={() => { setMode(value); setError(""); }}>{value === "create" ? "Create new" : "Join with a code"}</Button>)}
    </div>
    {mode === "create" ? <form noValidate onSubmit={create} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="organization-name">Organization name</Label><Input id="organization-name" autoComplete="organization" value={name} onChange={(event) => { setError(""); setName(event.target.value); if (!slugEdited) setSlug(slugify(event.target.value)); }} /></div>
      <div className="space-y-1"><Label htmlFor="organization-slug">Web address</Label><Input id="organization-slug" value={slug} aria-describedby="organization-slug-help" onChange={(event) => { setError(""); setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} /><p id="organization-slug-help" className="text-xs text-text-muted">Lowercase letters, numbers and hyphens. You can change the name later.</p></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : "Create organization"}</Button>
    </form> : <form noValidate onSubmit={join} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="join-code">Join code</Label><Input id="join-code" autoComplete="off" placeholder="ABCDE-12345" value={code} onChange={(event) => { setError(""); setCode(event.target.value.toUpperCase()); }} /><p className="text-xs text-text-muted">Ask an owner or admin of your organization for the code. They approve your request before you get access.</p></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Request to join"}</Button>
    </form>}</>}
    {requests.length > 0 && <div className="space-y-2" aria-live="polite"><h2 className="text-sm font-semibold">Waiting for approval</h2>
      <ul className="space-y-2">{requests.map((row) => <li key={row.request_id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"><span>{row.organization?.name || "Organization"}</span><Button type="button" size="sm" variant="ghost" onClick={() => void cancel(row.request_id)}>Cancel request</Button></li>)}</ul>
      <p className="text-xs text-text-muted">You will see the organization in your workspace after it is approved.</p></div>}
  </Panel>;
}

function ProductStep({ created, plan }: { created: Created; plan: ChosenPlan | null }) {
  const { selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Selecting the organization remounts this page, so it happens last, right before leaving.
  const openWorkspace = async (checkout = false) => {
    await selectOrganization(created.organization_id);
    clearCreated(); clearPlan();
    navigate(checkout && plan ? checkoutPath(created.organization_id, plan) : "/workspace", { replace: true });
  };
  const enable = async () => {
    setBusy(true); setError("");
    // Product routes take the organization from the URL; the header only has to agree with it.
    const previous = apiService.getOrganization();
    apiService.setOrganization(created.organization_id);
    try {
      const base = `organizations/${encodeURIComponent(created.organization_id)}/products/hr`;
      const activated = await apiService.post(`${base}/activate`, {});
      const admin = (activated?.data?.roles || []).find((role: { role_key: string }) => role.role_key === "super_admin");
      if (!admin) throw new Error("HR is on, but the administrator role is missing. Assign yourself a role from Products.");
      await apiService.put(`${base}/assignments`, created.membership_id, { role_id: admin.role_id });
    } catch (cause) {
      apiService.setOrganization(previous);
      setError(getErrorMessage(cause, "Could not turn on HR. Try again from Products."));
      setBusy(false);
      return;
    }
    await openWorkspace(true);
  };
  return <Panel title={`Turn on HR for ${created.name}`} lead={plan ? "You become the HR administrator, then confirm your plan and pay." : "You start on the free plan, and you become the HR administrator. You decide who else gets access."} plan={plan}>
    <Alert message={error} />
    <Button type="button" className="w-full" disabled={busy} onClick={() => void enable()}>{busy ? "Turning on HR…" : plan ? "Turn on HR and continue to checkout" : "Turn on HR"}</Button>
    <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => { setBusy(true); void openWorkspace(); }}>Not now</Button>
  </Panel>;
}

export default function GetStarted() {
  const { user, loading } = useAuthContext();
  const [, setStepSaved] = useState(0);
  const plan = useChosenPlan();
  useEffect(() => { document.title = "Get started | STECHAD HR"; }, []);
  if (loading) return <LoadingScreen label="Loading your account" />;
  if (!user) return <AccountStep plan={plan} />;
  if (!user.is_verified) return <VerifyStep email={user.email} plan={plan} />;
  const created = readCreated(user.user_id);
  if (created) return <ProductStep created={created} plan={plan} />;
  return <OrganizationStep plan={plan} onCreated={(next) => { saveCreated(user.user_id, next); setStepSaved((count) => count + 1); }} />;
}
