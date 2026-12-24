import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import apiService from "@stechad/platform-client/apiService";
import PasswordInput from "@stechad/ui/PasswordInput";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { googleSignInUrl } from "@stechad/platform-client/identityAuth";
import { useAuthContext } from "../hooks/useAuthContext";
import { emailError, passwordError } from "../lib/authValidation";
import { TERMS_REQUIRED, privacyUrl, termsAcceptance, termsUrl } from "../lib/terms";
import { checkInvite, isNotFound, joinPool, type PoolStatus } from "./api";
import { tpButton, tpGhost } from "./themes";

// Joining an organization's talent pool from its page: an account (or Google, or signing in), the email code,
// then the details the organization sees. Status afterwards comes from the session's organization list.
type Organization = { organization_id: string; slug: string; name: string; talent_pool?: { status: PoolStatus; interested_job_id: string | null } | null };
const field = "mt-1 block min-h-11 w-full rounded-[var(--tp-field-radius)] border border-[var(--tp-line)] bg-[var(--tp-bg)] px-3 text-sm text-[var(--tp-ink)] placeholder:text-[var(--tp-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--tp-accent)]";
const label = "block text-sm font-medium";
const docLink = "font-semibold underline underline-offset-2 text-[var(--tp-accent)]";
const MAX_CV_BYTES = 5 * 1024 * 1024;
const Alert = ({ message }: { message: string }) => message ? <p role="alert" className="text-sm font-medium text-[var(--tp-error,#dc2626)]">{message}</p> : null;
const Note = ({ children }: { children: ReactNode }) => <p className="text-xs text-[var(--tp-muted)]">{children}</p>;

function Field({ id, text, children }: { id: string; text: string; children: (props: { id: string; className: string }) => ReactNode }) {
  return <div><label htmlFor={id} className={label}>{text}</label>{children({ id, className: field })}</div>;
}

function AccountStep({ slug, organizationName }: { slug: string; organizationName: string }) {
  const { signup, authLoading } = useAuthContext();
  const location = useLocation();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "" });
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [termsError, setTermsError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = !form.first_name.trim() ? "Enter your first name" : emailError(form.email) || passwordError(form.password);
    if (problem) { setError(problem); return; }
    if (!accepted) { setTermsError(TERMS_REQUIRED); document.getElementById("tp-terms")?.focus(); return; }
    try {
      await signup({ ...form, confirm_password: form.password, ...termsAcceptance(), first_name: form.first_name.trim(), last_name: form.last_name.trim(), role: "account" });
      await apiService.post("auth/send-otp", { email: form.email.trim().toLowerCase(), purpose: "email_verification" }).catch(() => undefined);
    } catch (cause) { setError(getErrorMessage(cause, "Could not create your account. Try again.")); }
  };
  const google = async () => { window.location.assign(await googleSignInUrl("/google-auth/account", `/talent/${slug}${location.search}#join`)); };
  return <div className="space-y-4">
    <button type="button" className={`${tpGhost} w-full`} style={{ border: "1px solid var(--tp-line)" }} onClick={() => void google()}>Continue with Google</button>
    <Note>By continuing with Google you agree to the <a className={docLink} href={termsUrl()} target="_blank" rel="noopener noreferrer">Terms and Conditions</a> and <a className={docLink} href={privacyUrl()} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</Note>
    <p className="text-center text-xs uppercase tracking-wide text-[var(--tp-muted)]">or use your email</p>
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tp-first-name" text="First name">{(p) => <input {...p} autoComplete="given-name" value={form.first_name} onChange={set("first_name")} />}</Field>
        <Field id="tp-last-name" text="Last name">{(p) => <input {...p} autoComplete="family-name" value={form.last_name} onChange={set("last_name")} />}</Field>
      </div>
      <Field id="tp-email" text="Email">{(p) => <input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}</Field>
      <Field id="tp-password" text="Password">{(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={set("password")} />}</Field>
      <div>
        <div className="flex items-start gap-3">
          <input id="tp-terms" type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--tp-accent)]" checked={accepted} aria-invalid={Boolean(termsError)} aria-describedby={termsError ? "tp-terms-error" : undefined} onChange={(event) => { setAccepted(event.target.checked); setTermsError(""); }} />
          <label htmlFor="tp-terms" className="text-sm leading-snug">I agree to the <a className={docLink} href={termsUrl()} target="_blank" rel="noopener noreferrer">Terms and Conditions</a> and <a className={docLink} href={privacyUrl()} target="_blank" rel="noopener noreferrer">Privacy Policy</a><span className="sr-only"> (open in a new tab)</span>.</label>
        </div>
        {termsError && <p id="tp-terms-error" className="mt-1 pl-8 text-xs font-medium text-[var(--tp-error,#dc2626)]">{termsError}</p>}
      </div>
      <Alert message={error} />
      <button type="submit" className={`${tpButton} w-full`} disabled={authLoading}>{authLoading ? "Creating account…" : "Continue"}</button>
    </form>
    <Note>Already on STECHAD? <Link className={docLink} to="/login" state={{ from: { pathname: `/talent/${slug}`, search: location.search } }}>Sign in</Link> and join {organizationName}'s talent pool without a new account.</Note>
  </div>;
}

function VerifyStep({ email }: { email: string }) {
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
    catch (cause) { setError(getErrorMessage(cause, "That code did not work. Check it or send a new one.")); setBusy(false); }
  };
  const resend = async () => {
    setError(""); setNotice("");
    try { await apiService.post("auth/send-otp", { email, purpose: "email_verification" }); setNotice("We sent a new code."); }
    catch (cause) { setError(getErrorMessage(cause, "Could not send a code. Try again shortly.")); }
  };
  return <form noValidate onSubmit={submit} className="space-y-4">
    <p className="text-sm">Enter the 6-digit code we sent to <strong>{email}</strong>.</p>
    <Field id="tp-code" text="Verification code">{(p) => <input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => { setError(""); setCode(event.target.value); }} />}</Field>
    <Alert message={error} />{notice && <p role="status" className="text-sm">{notice}</p>}
    <button type="submit" className={`${tpButton} w-full`} disabled={busy}>{busy ? "Checking…" : "Verify email"}</button>
    <div className="flex flex-wrap gap-4 text-sm"><button type="button" className="underline underline-offset-2" onClick={() => void resend()}>Send a new code</button><button type="button" className="underline underline-offset-2" onClick={() => void logout()}>Use a different account</button></div>
  </form>;
}

function DetailsStep({ slug, organizationName, jobId, jobTitle }: { slug: string; organizationName: string; jobId: string | null; jobTitle?: string }) {
  const { selectOrganization } = useAuthContext();
  const [form, setForm] = useState({ specialization: "", city: "", country: "" });
  const [cv, setCv] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setForm((current) => ({ ...current, [key]: event.target.value })); };
  const pickCv = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setError("");
    if (file && (file.size > MAX_CV_BYTES || !/\.pdf$/i.test(file.name))) { setCv(null); event.target.value = ""; setError(file.size > MAX_CV_BYTES ? "Your CV can be up to 5 MB" : "Upload your CV as a PDF"); return; }
    setCv(file);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (form.specialization.trim().length < 2) { setError(`Tell ${organizationName} your main skill`); document.getElementById("tp-skill")?.focus(); return; }
    if (!consent) { setError(`Tick the box to share your details with ${organizationName}`); document.getElementById("tp-consent")?.focus(); return; }
    setBusy(true); setError("");
    try {
      const result = await joinPool(slug, { ...form, job_id: jobId, cv });
      await selectOrganization(result.organization.organization_id);
    } catch (cause) { setError(getErrorMessage(cause, "Could not join right now. Try again.")); setBusy(false); }
  };
  return <form noValidate onSubmit={submit} className="space-y-4">
    {jobTitle && <p className="rounded-[var(--tp-field-radius)] border border-[var(--tp-line)] p-3 text-sm">You're joining for <strong>{jobTitle}</strong>. You can apply once you're in.</p>}
    <Field id="tp-skill" text="Main skill or role">{(p) => <input {...p} maxLength={120} placeholder="For example: Electrician, UX designer" value={form.specialization} onChange={set("specialization")} />}</Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="tp-city" text="City (optional)">{(p) => <input {...p} autoComplete="address-level2" maxLength={100} value={form.city} onChange={set("city")} />}</Field>
      <Field id="tp-country" text="Country (optional)">{(p) => <input {...p} autoComplete="country-name" maxLength={100} value={form.country} onChange={set("country")} />}</Field>
    </div>
    <div><label htmlFor="tp-cv" className={label}>CV (optional)</label><input id="tp-cv" type="file" accept="application/pdf,.pdf" className={`${field} py-2 file:mr-3 file:rounded file:border-0 file:bg-[var(--tp-surface)] file:px-3 file:py-1 file:text-sm file:text-[var(--tp-ink)]`} onChange={pickCv} /><Note>PDF, up to 5 MB.</Note></div>
    <div className="flex items-start gap-3">
      <input id="tp-consent" type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--tp-accent)]" checked={consent} onChange={(event) => { setConsent(event.target.checked); setError(""); }} />
      <label htmlFor="tp-consent" className="text-sm leading-snug">I agree to share my profile and CV with <strong>{organizationName}</strong>. Only {organizationName} sees them.</label>
    </div>
    <Alert message={error} />
    <button type="submit" className={`${tpButton} w-full`} disabled={busy}>{busy ? "Joining…" : `Join ${organizationName}'s talent pool`}</button>
  </form>;
}

function Status({ organization }: { organization: Organization }) {
  const { selectOrganization } = useAuthContext();
  const navigate = useNavigate();
  const status = organization.talent_pool?.status;
  const open = async (path: string) => { await selectOrganization(organization.organization_id); navigate(path); };
  const box = (title: string, body: ReactNode, action?: ReactNode) => <div role="status" className="space-y-3"><p className="text-lg font-semibold">{title}</p><div className="text-sm text-[var(--tp-muted)]">{body}</div>{action}</div>;
  if (!status) return box(`You're already a member of ${organization.name}`, "Your access is set by the organization.", <button type="button" className={tpButton} onClick={() => void open("/workspace")}>Open your workspace</button>);
  if (status === "pending") return box(`Waiting for ${organization.name} to approve you`, `Thanks for joining. ${organization.name} reviews every profile, and you get access as soon as they approve you.`);
  if (status === "declined") return box(`${organization.name} didn't add you to their talent pool`, "You can still join other organizations' talent pools.");
  return box(`You're in ${organization.name}'s talent pool`, organization.talent_pool?.interested_job_id ? "The role you came for is waiting in your portal. Apply from there." : "Open your portal to see open roles and complete your profile.",
    <button type="button" className={tpButton} onClick={() => void open(organization.talent_pool?.interested_job_id ? "/dashboard/talent/jobs" : "/dashboard")}>Open your portal</button>);
}

// Someone who opened an emailed invite link learns which address lets them in straight away.
function InviteNote({ slug, organizationName }: { slug: string; organizationName: string }) {
  const location = useLocation();
  const code = new URLSearchParams(location.search).get("invite");
  const [state, setState] = useState<{ code: string; hint?: string; gone?: boolean } | null>(null);
  useEffect(() => {
    if (!code) return;
    let live = true;
    checkInvite(slug, code).then((invite) => live && setState({ code, hint: invite.email_hint }))
      .catch((error) => live && setState(isNotFound(error) ? { code, gone: true } : null));
    return () => { live = false; };
  }, [slug, code]);
  if (!code || state?.code !== code) return null;
  return <p className="mb-4 rounded-[var(--tp-field-radius)] border border-[var(--tp-line)] p-3 text-sm">
    {state.gone ? <>This invite link has expired or was cancelled. You can still join {organizationName}'s talent pool below.</>
      : <><strong>{organizationName} invited you.</strong> Use the address the invite was sent to ({state.hint}) and you'll join straight away.</>}
  </p>;
}

export default function JoinPanel({ slug, organizationName, jobId = null, jobTitle }: { slug: string; organizationName: string; jobId?: string | null; jobTitle?: string }) {
  const { user, loading, organizations, organizationLoading } = useAuthContext();
  const heading = useRef<HTMLDivElement>(null);
  const member = (organizations as Organization[] | null)?.find((row) => row.slug === slug);
  const step = loading || organizationLoading ? "loading" : !user ? "account" : !user.is_verified ? "verify" : member ? "status" : "details";
  // Moving between steps keeps the reader's place: focus follows the new step.
  useEffect(() => { if (step !== "loading" && step !== "account") heading.current?.focus(); }, [step]);
  return <div ref={heading} tabIndex={-1} className="focus:outline-none" aria-live="polite">
    {(step === "account" || step === "verify" || step === "details") && <InviteNote slug={slug} organizationName={organizationName} />}
    {step === "loading" ? <p role="status" className="text-sm text-[var(--tp-muted)]">Loading…</p>
      : step === "account" ? <AccountStep slug={slug} organizationName={organizationName} />
      : step === "verify" ? <VerifyStep email={user.email} />
      : step === "status" ? <Status organization={member!} />
      : <DetailsStep slug={slug} organizationName={organizationName} jobId={jobId} jobTitle={jobTitle} />}
  </div>;
}
