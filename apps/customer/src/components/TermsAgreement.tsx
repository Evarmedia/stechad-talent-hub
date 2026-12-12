import { privacyUrl, termsUrl } from "../lib/terms";

const link = "font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
// Both documents open in a new tab so the half-filled sign-up form is kept.
const Documents = () => <>
  <a className={link} href={termsUrl()} target="_blank" rel="noopener noreferrer">Terms and Conditions</a> and{" "}
  <a className={link} href={privacyUrl()} target="_blank" rel="noopener noreferrer">Privacy Policy</a>
</>;

// The required agreement on a sign-up form. The error shows under the box when someone submits without ticking it.
export function TermsAgreement({ checked, onChange, error, disabled }: { checked: boolean; onChange: (checked: boolean) => void; error?: string; disabled?: boolean }) {
  return <div>
    <div className="flex items-start gap-3">
      <input id="accept-terms" type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed" checked={checked} disabled={disabled} required aria-invalid={Boolean(error)} aria-describedby={error ? "accept-terms-error" : undefined} onChange={(event) => onChange(event.target.checked)} />
      <label htmlFor="accept-terms" className="text-sm leading-snug text-text-main">I agree to the <Documents /><span className="sr-only"> (open in a new tab)</span>.</label>
    </div>
    {error && <p id="accept-terms-error" className="mt-1 pl-8 text-xs text-destructive">{error}</p>}
  </div>;
}

// Google sign-up creates the account in one step, so the agreement is stated beside the button.
export const GoogleTermsNote = () => <p className="text-center text-xs text-text-muted">By continuing with Google you agree to the <Documents />.</p>;
