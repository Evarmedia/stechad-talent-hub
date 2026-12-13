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

// Business sign-up for a product: account (with the company name) → email check → the organization
// is set up with HR on and the founder as administrator → the plan's trial, checkout or the workspace.
// Joining with a code ends at a pending request; an owner or admin approves it.
const destination = "/get-started?product=hr";
const slugify = (name: string) => name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
const companyError = (name: string) => name.trim().length < 2 ? "Enter your company name" : name.trim().length > 200 ? "Use 200 characters or fewer for the company name" : "";
type JoinRequest = { request_id: string; status: string; organization?: { name?: string } | null };
type SetupResult = { organization: { organization_id: string; name: string }; trial_started: boolean };
// Selecting the new organization remounts this page (OrganizationBoundary) before it can leave,
// so the tab remembers that setup is finishing; the remounted page waits instead of showing a form again.
const finishingKey = "stechad_get_started_finishing";
const isFinishing = (userId: string) => {
  try { const saved = JSON.parse(sessionStorage.getItem(finishingKey) || "null"); return saved?.user_id === userId && Date.now() - saved.at < 30_000; }
  catch { return false; }
};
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
// Ends setup: the trial already started, or checkout for the chosen plan, or the workspace.
function useFinishSetup(plan: ChosenPlan | null) {
  const { user, selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  return async ({ organization, trial_started }: SetupResult) => {
    sessionStorage.setItem(finishingKey, JSON.stringify({ user_id: user?.user_id, at: Date.now() }));
    try {
      await selectOrganization(organization.organization_id);
      clearPlan();
      navigate(plan && !trial_started ? checkoutPath(organization.organization_id, plan) : "/workspace", { replace: true });
    } finally { sessionStorage.removeItem(finishingKey); }
  };
}
const setupOrganization = async (input: { name: string; slug?: string }, plan: ChosenPlan | null): Promise<SetupResult> =>
  (await apiService.post("organizations/setup", { ...input, ...(plan ? { plan_id: plan.plan_id, seats: plan.seats } : {}) })).data;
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
  const next = !plan.trial_days ? "After setup, you confirm the price and pay."
    : trialUsed ? "You've already used your free trial, so this plan starts paid. After setup, you confirm the price and pay."
    : `Your ${plan.trial_days}-day free trial starts as soon as your organization is set up. No payment needed now.`;
  return <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"><span className="font-semibold">{plan.name || "Your chosen plan"} · {plan.seats} {plan.seats === 1 ? "person" : "people"}.</span> {next}</p>;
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
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", company_name: "", password: "", confirm_password: "" });
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = !form.first_name.trim() ? "Enter your first name" : emailError(form.email) || companyError(form.company_name) || passwordError(form.password) || (form.password !== form.confirm_password ? "Passwords do not match" : "");
    if (problem) { setError(problem); return; }
    if (!accepted) { setTermsError(TERMS_REQUIRED); document.getElementById("accept-terms")?.focus(); return; }
    try {
      await signup({ ...form, ...termsAcceptance(), first_name: form.first_name.trim(), last_name: form.last_name.trim(), company_name: form.company_name.trim(), role: "account" });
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
      <div className="space-y-1"><Label htmlFor="company-name">Company name</Label><Input id="company-name" autoComplete="organization" maxLength={200} value={form.company_name} onChange={set("company_name")} /></div>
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

// Join requests this person is waiting on, with a way to cancel each.
function useJoinRequests() {
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const load = () => apiService.get("organizations/join-requests").then((response) => setRequests((response?.data?.requests || []).filter((row: JoinRequest) => row.status === "pending"))).catch(() => undefined);
  useEffect(() => { void load(); }, []);
  return { requests, load };
}
function PendingRequests({ requests, onCancel }: { requests: JoinRequest[]; onCancel: (requestId: string) => void }) {
  if (!requests.length) return null;
  return <div className="space-y-2" aria-live="polite"><h2 className="text-sm font-semibold">Waiting for approval</h2>
    <ul className="space-y-2">{requests.map((row) => <li key={row.request_id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"><span>{row.organization?.name || "Organization"}</span><Button type="button" size="sm" variant="ghost" onClick={() => onCancel(row.request_id)}>Cancel request</Button></li>)}</ul>
    <p className="text-xs text-text-muted">You will see the organization in your workspace after it is approved.</p></div>;
}

// After email verification: the company name from sign-up becomes the organization, without asking again.
function SetupStep({ name: saved, plan }: { name: string; plan: ChosenPlan | null }) {
  const finish = useFinishSetup(plan);
  const [name, setName] = useState(saved);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const started = useRef(false);
  const run = async (value: string) => {
    const problem = companyError(value);
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try { await finish(await setupOrganization({ name: value.trim() }, plan)); }
    catch (cause) { setError(getErrorMessage(cause, "Could not set up your organization. Try again.")); setBusy(false); }
  };
  // Sets up once, with the name saved at sign-up; later attempts come from the form.
  const latestRun = useRef(run);
  latestRun.current = run;
  useEffect(() => { if (!started.current) { started.current = true; void latestRun.current(saved); } }, [saved]);
  if (busy && !error) return <LoadingScreen label={`Setting up ${saved}`} />;
  return <Panel title="Finish setting up your organization" lead="We couldn't create it yet. Check the name and try again." plan={plan}>
    <form noValidate onSubmit={(event) => { event.preventDefault(); void run(name); }} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="company-name">Company name</Label><Input id="company-name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); }} /></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy && !error}>Try again</Button>
    </form>
  </Panel>;
}

// No organization yet (Google sign-up, or an older account): one question, then the same setup.
function CompanyStep({ plan, onJoin }: { plan: ChosenPlan | null; onJoin: () => void }) {
  const finish = useFinishSetup(plan);
  const { requests, load } = useJoinRequests();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = companyError(name);
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try { await finish(await setupOrganization({ name: name.trim() }, plan)); }
    catch (cause) { setError(getErrorMessage(cause, "Could not set up your organization. Try again.")); setBusy(false); }
  };
  const cancel = async (requestId: string) => {
    try { await apiService.delete("organizations/join-requests", requestId); await load(); }
    catch (cause) { setError(getErrorMessage(cause)); }
  };
  return <Panel title="What's your company called?" lead="We'll create your organization with HR turned on, and you'll be its administrator." plan={plan}>
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="company-name">Company name</Label><Input id="company-name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); }} /></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Setting up…" : plan ? "Create organization and continue" : "Create organization"}</Button>
    </form>
    <p className="text-sm text-text-muted">Is your company already on STECHAD? <button type="button" className="font-semibold text-primary underline" onClick={onJoin}>Join with a code</button></p>
    <PendingRequests requests={requests} onCancel={(id) => void cancel(id)} />
  </Panel>;
}

function OrganizationStep({ plan, joining }: { plan: ChosenPlan | null; joining: boolean }) {
  const { organizations, selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  const { search } = useLocation();
  const finish = useFinishSetup(plan);
  // ?add=1 is set by the in-app links to create or join an organization: open straight on the form.
  const [adding, setAdding] = useState(() => joining || new URLSearchParams(search).get("add") === "1");
  const [mode, setMode] = useState<"create" | "join">(joining ? "join" : "create");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { requests, load: loadRequests } = useJoinRequests();
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const finalSlug = slug || slugify(name);
    const problem = companyError(name);
    if (problem) { setError(problem); return; }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) { setError("Use lowercase letters, numbers and single hyphens in the web address"); return; }
    setBusy(true); setError("");
    try { await finish(await setupOrganization({ name: name.trim(), slug: finalSlug }, plan)); }
    catch (cause) { setError(getErrorMessage(cause, "Could not create the organization. Try another web address.")); setBusy(false); }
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
      <div className="space-y-1"><Label htmlFor="organization-name">Organization name</Label><Input id="organization-name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); if (!slugEdited) setSlug(slugify(event.target.value)); }} /></div>
      <div className="space-y-1"><Label htmlFor="organization-slug">Web address</Label><Input id="organization-slug" value={slug} aria-describedby="organization-slug-help" onChange={(event) => { setError(""); setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} /><p id="organization-slug-help" className="text-xs text-text-muted">Lowercase letters, numbers and hyphens. You can change the name later.</p></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : plan ? "Create organization and continue" : "Create organization"}</Button>
      <p className="text-xs text-text-muted">HR is turned on for it, and you become its administrator.</p>
    </form> : <form noValidate onSubmit={join} className="space-y-4">
      <div className="space-y-1"><Label htmlFor="join-code">Join code</Label><Input id="join-code" autoComplete="off" placeholder="ABCDE-12345" value={code} onChange={(event) => { setError(""); setCode(event.target.value.toUpperCase()); }} /><p className="text-xs text-text-muted">Ask an owner or admin of your organization for the code. They approve your request before you get access.</p></div>
      <Alert message={error} />
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Request to join"}</Button>
    </form>}</>}
    <PendingRequests requests={requests} onCancel={(id) => void cancel(id)} />
  </Panel>;
}

export default function GetStarted() {
  const { user, organizations, loading } = useAuthContext();
  const { search } = useLocation();
  const [joining, setJoining] = useState(false);
  const plan = useChosenPlan();
  useEffect(() => { document.title = "Get started | STECHAD HR"; }, []);
  if (loading) return <LoadingScreen label="Loading your account" />;
  if (!user) return <AccountStep plan={plan} />;
  if (!user.is_verified) return <VerifyStep email={user.email} plan={plan} />;
  if (isFinishing(user.user_id)) return <LoadingScreen label="Opening your workspace" />;
  if (user.pending_organization_name) return <SetupStep name={user.pending_organization_name} plan={plan} />;
  if (!organizations?.length && !joining && new URLSearchParams(search).get("add") !== "1") return <CompanyStep plan={plan} onJoin={() => setJoining(true)} />;
  return <OrganizationStep plan={plan} joining={joining} />;
}
