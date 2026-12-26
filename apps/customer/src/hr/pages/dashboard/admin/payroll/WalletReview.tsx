import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import { Checkbox } from "@stechad/ui/checkbox";
import { Label } from "@stechad/ui/label";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { isStale } from "../../../../hooks/usePayroll";
import { PAYROLL_TERMS_VERSION, payrollTerms } from "./payrollTerms";
import { fields, steps, type StepKey } from "./walletApplication";
import type { StepProps } from "./WalletFields";
import WalletSummary from "./WalletSummary";

type Props = Omit<StepProps, "onNext" | "onUnsaved"> & { unsaved: StepKey[]; onGo: (step: StepKey, field?: string) => void; onSubmitted: () => void };
// The last step: everything together, what is still missing, the terms, and submitting for people who may.
export default function WalletReview({ application, unsaved, onApplication, onRefused, onGo, onSubmitted, onBack }: Props) {
  const [accepted, setAccepted] = useState(false), [unticked, setUnticked] = useState(false), [failed, setFailed] = useState(""), [busy, setBusy] = useState(false);
  const { missing, can_submit, paid_plan, status } = application, again = status === "rejected";
  const names = steps.filter(([key]) => key !== "documents" && unsaved.includes(key)).map(([, label]) => label);
  const billing = <Link className="text-primary underline" to="/organization/billing">Billing</Link>;
  // Why it can't be submitted now, most fundamental first. The server checks all of this again.
  const blocked: ReactNode = application.terms_version !== PAYROLL_TERMS_VERSION ? "The payroll terms have changed since this page was loaded. Reload the page to read the new ones."
    : !paid_plan ? <>A wallet needs a paid plan that includes payroll. On a trial or the Free plan you can fill everything in, and submit it once the organization has a paid plan. Choose one in {billing}.</>
      : names.length ? `${names.join(" and ")} ${names.length === 1 ? "has" : "have"} changes that aren't saved. Go back and save them first.`
        : unsaved.length ? "A document is still uploading. You can submit once it is done."
          : missing.length ? "Fill in what is missing first." : null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || blocked) return;
    setFailed("");
    if (!accepted) { setUnticked(true); document.getElementById("wallet-terms-accepted")?.focus(); return; }
    setBusy(true);
    try { const response = await api.post("payroll/application/submit", { revision: application.revision, terms_version: PAYROLL_TERMS_VERSION }); onApplication(response.data); notify.success("Application sent to STECHAD."); onSubmitted(); }
    catch (cause) {
      // Someone changed it since it was read here. They see the latest and accept again before it goes.
      if (isStale(cause)) { setAccepted(false); setFailed("Someone else changed this application, so it was not submitted. Check the latest details above, then submit again."); }
      else setFailed(getErrorMessage(cause));
      onRefused(cause);
    } finally { setBusy(false); }
  };
  return <div className="space-y-6">
    {missing.length > 0 && <section aria-labelledby="wallet-missing" className="space-y-3 rounded-lg border border-amber-600/40 bg-amber-50 p-4"><h4 id="wallet-missing" className="text-sm font-semibold">Still missing: {missing.length}</h4>
      <ul className="flex flex-wrap gap-2">{missing.map(key => fields[key] && <li key={key}><Button type="button" size="sm" variant="outline" onClick={() => onGo(fields[key].step, fields[key].id)}><span className="sr-only">Add: </span>{fields[key].label}</Button></li>)}</ul></section>}
    <WalletSummary application={application} onEdit={onGo} />
    <div className="space-y-2"><h4 id="wallet-terms" className="text-sm font-semibold">Payroll terms</h4>
      <div role="region" aria-labelledby="wallet-terms" tabIndex={0} className="max-h-72 space-y-4 overflow-y-auto rounded-lg border bg-muted/40 p-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{payrollTerms.map(({ title, text }) => <div key={title} className="max-w-prose space-y-1.5"><h5 className="font-semibold">{title}</h5>{text.map(line => <p key={line}>{line}</p>)}</div>)}</div></div>
    {can_submit ? <form noValidate onSubmit={event => void submit(event)} className="space-y-4">
      <div className="space-y-2"><div className="flex items-start gap-2"><Checkbox id="wallet-terms-accepted" className="mt-0.5" checked={accepted} disabled={busy} aria-invalid={unticked || undefined} aria-describedby={unticked ? "wallet-terms-error" : undefined} onCheckedChange={checked => { setAccepted(checked === true); setUnticked(false); }} /><Label htmlFor="wallet-terms-accepted" className="leading-5">I accept the payroll terms for {application.company.legal_name || "the company"}</Label></div>
        {unticked && <p id="wallet-terms-error" role="alert" className="text-sm text-destructive">Read the terms and tick this box to submit.</p>}</div>
      {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">{blocked && <p id="wallet-blocked" className="min-w-0 basis-full text-sm text-amber-800">{blocked}</p>}
        <Button type="button" variant="outline" disabled={busy} onClick={onBack}>Back</Button><Button disabled={Boolean(blocked) || busy} aria-busy={busy} aria-describedby={blocked ? "wallet-blocked" : undefined}>{busy ? "Submitting…" : again ? "Submit again" : "Submit application"}</Button></div>
    </form> : <div className="space-y-3 border-t pt-4 text-sm"><p className="font-medium">An organization owner or admin has to submit this, because it accepts the payroll terms for the company.</p>
      <p className="text-muted-foreground">{missing.length || unsaved.length ? "You can fill in everything here first." : "Everything is filled in. Ask one of them to open this page and submit it."} They also need the HR permission to prepare payroll.{!paid_plan && <> The organization needs a paid plan that includes payroll as well, which they can choose in {billing}.</>}</p>
      <div className="flex justify-end"><Button type="button" variant="outline" onClick={onBack}>Back</Button></div></div>}
  </div>;
}
