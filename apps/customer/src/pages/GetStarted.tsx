import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import LoadingScreen from "@stechad/ui/LoadingScreen";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { googleSignInUrl } from "@stechad/platform-client/identityAuth";
import { useAuthContext } from "../hooks/useAuthContext";
import { emailError, MIN_PASSWORD_LENGTH, passwordError } from "../lib/authValidation";
import { TERMS_REQUIRED, termsAcceptance } from "../lib/terms";
import AuthField from "../components/AuthField";
import GoogleSignIn from "../components/GoogleSignIn";
import SplitScreen from "../components/SplitScreen";
import { TermsAgreement } from "../components/TermsAgreement";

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

function Panel({ title, lead, plan, step, children }: { title: string; lead?: string; plan?: ChosenPlan | null; step?: 1 | 2 | 3; children: ReactNode }) {
  return <SplitScreen title={title} lead={lead} step={step} focusTitle>
    <PlanSummary plan={plan ?? null} />
    {children}
  </SplitScreen>;
}
const action = "h-11 w-full font-semibold";
const Alert = ({ message }: { message: string }) => message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null;

const noErrors = { first_name: "", email: "", company_name: "", password: "" };
function AccountStep({ plan }: { plan: ChosenPlan | null }) {
  const { signup, authLoading } = useAuthContext();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", company_name: "", password: "" });
  const [errors, setErrors] = useState(noErrors);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState("");
  // The props of one field: its id is the key with a hyphen, like "first-name".
  const field = (key: keyof typeof form) => ({
    id: key.replace("_", "-"), value: form[key], error: (errors as Record<string, string>)[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setErrors((current) => ({ ...current, [key]: "" })); setForm((current) => ({ ...current, [key]: event.target.value })); },
  });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = { first_name: form.first_name.trim() ? "" : "Enter your first name", email: emailError(form.email), company_name: companyError(form.company_name), password: passwordError(form.password) };
    const first = (Object.keys(found) as (keyof typeof found)[]).find((key) => found[key]);
    setErrors(found); setTermsError(accepted ? "" : TERMS_REQUIRED);
    if (first || !accepted) { document.getElementById(first ? first.replace("_", "-") : "accept-terms")?.focus(); return; }
    try {
      await signup({ ...form, confirm_password: form.password, ...termsAcceptance(), first_name: form.first_name.trim(), last_name: form.last_name.trim(), company_name: form.company_name.trim(), role: "account" });
      await apiService.post("auth/send-otp", { email: form.email.trim().toLowerCase(), purpose: "email_verification" }).catch(() => undefined);
    } catch (cause) { setError(getErrorMessage(cause, "Could not create your account. Try again.")); }
  };
  const google = async () => { window.location.assign(await googleSignInUrl("/google-auth/account", destination)); };
  return <Panel step={1} title="Set up HR for your company" lead={plan ? undefined : "Free for teams of up to 5 people. No card needed."} plan={plan}>
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <AuthField label="First name" autoComplete="given-name" {...field("first_name")} />
        <AuthField label="Last name" autoComplete="family-name" {...field("last_name")} />
      </div>
      <AuthField label="Work email" type="email" autoComplete="email" {...field("email")} />
      <AuthField label="Company name" autoComplete="organization" maxLength={200} {...field("company_name")} />
      <AuthField label="Password" type="password" autoComplete="new-password" hint={`At least ${MIN_PASSWORD_LENGTH} characters`} {...field("password")} />
      <TermsAgreement checked={accepted} error={termsError} disabled={authLoading} onChange={(checked) => { setAccepted(checked); setTermsError(""); }} />
      <Alert message={error} />
      <Button type="submit" className={action} disabled={authLoading}>{authLoading ? "Creating account…" : "Create account"}</Button>
    </form>
    <GoogleSignIn disabled={authLoading} onClick={() => void google()} />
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
  return <Panel step={2} title="Check your email" lead={`Enter the 6-digit code we sent to ${email}.`} plan={plan}>
    <form noValidate onSubmit={submit} className="space-y-4">
      <AuthField id="verification-code" label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => { setError(""); setCode(event.target.value); }} />
      <Alert message={error} />{notice && <p role="status" className="text-sm text-text-muted">{notice}</p>}
      <Button type="submit" className={action} disabled={busy}>{busy ? "Checking…" : "Verify email"}</Button>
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
  return <Panel step={3} title="Finish setting up your organization" lead="We couldn't create it yet. Check the name and try again." plan={plan}>
    <form noValidate onSubmit={(event) => { event.preventDefault(); void run(name); }} className="space-y-4">
      <AuthField id="company-name" label="Company name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); }} />
      <Alert message={error} />
      <Button type="submit" className={action} disabled={busy && !error}>Try again</Button>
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
  return <Panel step={3} title="What's your company called?" lead="We'll create your organization with HR turned on, and you'll be its administrator." plan={plan}>
    <form noValidate onSubmit={submit} className="space-y-4">
      <AuthField id="company-name" label="Company name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); }} />
      <Alert message={error} />
      <Button type="submit" className={action} disabled={busy}>{busy ? "Setting up…" : plan ? "Create organization and continue" : "Create organization"}</Button>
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
      <AuthField id="organization-name" label="Organization name" autoComplete="organization" maxLength={200} value={name} onChange={(event) => { setError(""); setName(event.target.value); if (!slugEdited) setSlug(slugify(event.target.value)); }} />
      <AuthField id="organization-slug" label="Web address" hint="Lowercase letters, numbers and hyphens. You can change the name later." value={slug} onChange={(event) => { setError(""); setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} />
      <Alert message={error} />
      <Button type="submit" className={action} disabled={busy}>{busy ? "Creating…" : plan ? "Create organization and continue" : "Create organization"}</Button>
      <p className="text-xs text-text-muted">HR is turned on for it, and you become its administrator.</p>
    </form> : <form noValidate onSubmit={join} className="space-y-4">
      <AuthField id="join-code" label="Join code" hint="Ask an owner or admin of your organization for the code. They approve your request before you get access." autoComplete="off" placeholder="ABCDE-12345" value={code} onChange={(event) => { setError(""); setCode(event.target.value.toUpperCase()); }} />
      <Alert message={error} />
      <Button type="submit" className={action} disabled={busy}>{busy ? "Sending…" : "Request to join"}</Button>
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
