import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent } from "@stechad/ui/card";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date } from "@stechad/platform-client/contracts/billing";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import BankAccountForm from "../../../../components/BankAccountForm";
import { usePayroll } from "../../../../hooks/usePayroll";
import { firstOpenStep, missingIn, steps, type StepKey, type WalletApplication } from "./walletApplication";
import WalletDocuments from "./WalletDocuments";
import { CompanyStep, DirectorStep, type StepProps } from "./WalletFields";
import WalletReview from "./WalletReview";
import WalletSummary from "./WalletSummary";

export const WhatAWalletIs = () => <p>Your payroll wallet is an account at FairsurePay that holds the money for your team's pay. You send money to it by bank transfer, and each approved payroll is paid from it. What is left over can go back to your company's bank account.</p>;
const titleClass = "rounded-sm text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4";
const focus = (...ids: string[]) => setTimeout(() => ids.map(id => document.getElementById(id)).find(Boolean)?.focus());
// Refusals that mean the application, or what it depends on, is not what this page last read.
const OUT_OF_DATE = ["PAYROLL_APPLICATION_LOCKED", "PAYROLL_CHANGED", "PAYROLL_APPLICATION_INCOMPLETE", "PAYROLL_PAID_PLAN_REQUIRED", "PAYROLL_SUBMIT_FORBIDDEN", "PAYROLL_DOCUMENT_NOT_FOUND"];

function AccountStep({ application, onApplication, onRefused, onUnsaved, onNext, onBack }: StepProps) {
  const [editing, setEditing] = useState(false), [closed, setClosed] = useState(false);
  const account = application.withdrawal_account, close = () => { setEditing(false); setClosed(true); };
  const onTyped = useCallback((typed: boolean) => onUnsaved("account", typed), [onUnsaved]);
  const save = async (chosen: { bank_code: string; account_number: string }) => {
    try { const response = await api.putNoId("payroll/application/withdrawal-account", chosen); onApplication(response.data); notify.success("Company bank account saved."); close(); }
    catch (cause) { onRefused(cause); throw cause; }
  };
  return <div className="space-y-5">
    <p className="max-w-prose text-sm text-muted-foreground">Money in the wallet can only ever be sent back to this account, whoever asks. Use one in the company's own name: STECHAD compares the bank's name for it with your legal name.</p>
    {account && <div className="rounded-lg border p-4"><p className="font-medium">{account.bank_name}</p><p className="font-mono text-sm tabular-nums">{account.account_number}</p><p className="break-words text-sm">{account.account_name}</p></div>}
    {!account || editing ? <BankAccountForm choose="Choose the bank" action="Save bank account" autoFocus={editing} note="Save only if this is the company's account." onSave={save} onCancel={account ? close : undefined} onTyped={onTyped} />
      : <Button type="button" variant="outline" autoFocus={closed} onClick={() => setEditing(true)}>Use a different account</Button>}
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={onBack}>Back</Button><Button type="button" onClick={onNext}>Continue</Button></div>
  </div>;
}

function Steps({ application, step, unsaved, onGo }: { application: WalletApplication; step: StepKey; unsaved: StepKey[]; onGo: (step: StepKey) => void }) {
  return <nav aria-label="Application steps"><ol className="flex justify-between gap-1 md:flex-col md:justify-start">{steps.map(([key, label], index) => {
    const missing = missingIn(application, key).length, here = key === step, review = key === "review", done = !missing && !review && !unsaved.includes(key);
    const note = unsaved.includes(key) ? key === "documents" ? "Uploading" : "Not saved" : review ? "" : missing ? `${missing} missing` : "Done";
    return <li key={key}><button type="button" aria-current={here ? "step" : undefined} onClick={() => onGo(key)} className={`flex min-h-11 w-full min-w-11 items-center justify-center gap-3 border-0 p-1.5 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:justify-start md:px-2 ${here ? "bg-muted" : "bg-transparent"}`}>
      <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${done ? "bg-primary text-white" : here ? "border-2 border-primary text-primary" : "border border-border bg-background text-muted-foreground"}`}>{done ? <Check size={14} /> : index + 1}</span>
      <span className="sr-only md:not-sr-only"><span className={`block text-sm ${here ? "font-semibold" : "font-medium"}`}>{label}</span>{note && <span className={`block text-xs ${unsaved.includes(key) ? "text-amber-700" : "text-muted-foreground"}`}><span className="sr-only">: </span>{note}</span>}</span>
    </button></li>;
  })}</ol></nav>;
}

type Shared = Pick<StepProps, "application" | "onApplication" | "onRefused">;
function ApplicationForm({ application, onApplication, onRefused }: Shared) {
  const [step, setStep] = useState(() => firstOpenStep(application)), [unsaved, setUnsaved] = useState<StepKey[]>([]);
  const markUnsaved = useCallback((part: StepKey, is: boolean) => setUnsaved(current => current.includes(part) === is ? current : is ? [...current, part] : current.filter(key => key !== part)), []);
  useEffect(() => {
    if (!unsaved.length) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const go = (next: StepKey, field?: string) => { setStep(next); focus(...(field ? [field] : []), `wallet-step-${next}`); };
  const at = steps.findIndex(([key]) => key === step), shared = { application, onApplication, onRefused, onUnsaved: markUnsaved };
  const move = { onNext: () => go(steps[at + 1][0]), onBack: () => go(steps[at - 1][0]) };
  const rejected = application.status === "rejected";
  const content: Record<StepKey, React.ReactNode> = {
    company: <CompanyStep {...shared} onNext={move.onNext} />, director: <DirectorStep {...shared} {...move} />,
    documents: <WalletDocuments {...shared} {...move} />, account: <AccountStep {...shared} {...move} />,
    review: <WalletReview {...shared} unsaved={unsaved} onGo={go} onBack={move.onBack} onSubmitted={() => focus("wallet-title")} />,
  };
  return <section aria-labelledby="wallet-title" className="space-y-6">
    <div className="max-w-prose space-y-2 text-sm"><h2 id="wallet-title" tabIndex={-1} className={titleClass}>Apply for a payroll wallet</h2><WhatAWalletIs />
      {!rejected && <p className="text-muted-foreground">STECHAD checks this application before the wallet opens. What you save is kept as a draft, so you can leave and carry on later.</p>}</div>
    {rejected && <section aria-labelledby="wallet-rejected" className="max-w-5xl space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm"><h3 id="wallet-rejected" className="font-semibold">STECHAD did not approve this application{application.decided_at ? ` on ${date(application.decided_at)}` : ""}</h3><p className="whitespace-pre-line break-words">{application.rejection_reason}</p><p className="text-muted-foreground">Correct it below, then submit it again.</p></section>}
    <Card className="max-w-5xl"><CardContent className="grid gap-5 p-4 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 md:p-6">
      <Steps application={application} step={step} unsaved={unsaved} onGo={go} />
      {/* Every step stays on the page, hidden, so nothing typed or uploading is lost by looking at another one. */}
      <div className="min-w-0">{steps.map(([key, label], index) => <section key={key} hidden={key !== step} aria-labelledby={`wallet-step-${key}`} className="space-y-4">
        <div><p className="text-xs text-muted-foreground md:hidden">Step {index + 1} of {steps.length}{missingIn(application, key).length > 0 && `, ${missingIn(application, key).length} missing`}</p><h3 id={`wallet-step-${key}`} tabIndex={-1} className={titleClass}>{label}</h3></div>{content[key]}
      </section>)}</div>
    </CardContent></Card>
  </section>;
}

function Submitted({ application, onApplication, onRefused }: Shared) {
  const { data: status } = usePayroll();
  const [confirming, setConfirming] = useState(false), opening = status?.wallet?.status === "creating";
  const pullBack = async () => {
    try {
      const response = await api.post("payroll/application/reopen", {}); onApplication(response.data);
      if (response.data.status === "draft") notify.success("The application is a draft again.");
      else notify.info("STECHAD had already turned this application down, so there was nothing to pull back. The reason is on this page.");
    } catch (cause) { onRefused(cause); throw cause; }
  };
  return <section aria-labelledby="wallet-title" className="max-w-3xl space-y-6">
    <div className="space-y-4 rounded-lg border p-4 text-sm md:p-6">
      <div className="space-y-1"><div className="flex flex-wrap items-center gap-3"><h2 id="wallet-title" tabIndex={-1} className={titleClass}>Wallet application</h2><Badge variant="outline" className="border-amber-600/40 text-amber-700">{opening ? "Wallet being opened" : "Waiting for STECHAD"}</Badge></div>
        <p className="text-muted-foreground">Submitted{application.submitted_at ? ` ${date(application.submitted_at)}` : ""}{application.submitted_by ? ` by ${application.submitted_by}` : ""}.</p></div>
      {opening ? <p>STECHAD has started opening your wallet with FairsurePay, so the application can't be changed now. We email the owners and the person who submitted it when it is ready.</p>
        : <><div><h3 className="font-semibold">What happens next</h3><ol className="mt-2 list-decimal space-y-1 pl-5"><li>STECHAD checks the company, the director and the documents.</li><li>If something needs correcting, you get the reason and can submit it again.</li><li>Once it is approved, FairsurePay opens the wallet, and the account to send money to appears here.</li></ol></div>
          <p>The owners and the person who submitted it get an email as soon as there is a decision.</p>
          <div className="space-y-2 border-t pt-4"><Button variant="outline" onClick={() => setConfirming(true)}>Pull back to edit</Button><p className="text-xs text-muted-foreground">Only while STECHAD hasn't started opening the wallet.</p></div></>}
    </div>
    <div className="space-y-3"><h3 className="font-semibold">What you sent</h3><WalletSummary application={application} /></div>
    {confirming && <ReasonDialog title="Pull back this application" requireReason={false} variant="default" action="Pull back" dismiss="Leave it" onConfirm={pullBack} onClose={() => setConfirming(false)} description="STECHAD stops looking at it and it becomes a draft again. Nothing you filled in is lost. An organization owner or admin has to submit it again." />}
  </section>;
}

export default function WalletApplicationPage() {
  const { reload: reloadStatus } = usePayroll();
  const remote = useRemoteData<WalletApplication>("payroll/application"), { reload } = remote;
  const [answer, setAnswer] = useState<WalletApplication | null>(null);
  // Every change answers with the whole application. Answers can arrive out of order, so the highest revision is shown.
  const onApplication = useCallback((next: WalletApplication) => setAnswer(current => current && current.revision > next.revision ? current : next), []);
  const application = remote.data && answer && answer.revision > remote.data.revision ? answer : remote.data;
  const decided = application?.status;
  // The menu's status was read earlier. Once the application is with STECHAD, ask again whether its wallet is being opened or open.
  useEffect(() => { if (decided === "submitted" || decided === "approved") reloadStatus(); }, [decided, reloadStatus]);
  const onRefused = useCallback((cause: unknown) => {
    const code = (cause as { code?: string } | null)?.code || "";
    if (code === "PAYROLL_APPLICATION_LOCKED") { notify.info("This application is already with STECHAD, so nothing was changed."); reloadStatus(); }
    if (OUT_OF_DATE.includes(code)) reload();
  }, [reload, reloadStatus]);
  if (!application) return <ServerDataState embedded title="Wallet application" error={remote.error} onRetry={reload} />;
  const shared = { application, onApplication, onRefused };
  return <>
    {remote.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{remote.error}</p><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}
    {application.status === "approved" ? <section aria-labelledby="wallet-title" className="max-w-2xl space-y-3 rounded-lg border p-4 text-sm md:p-6"><h2 id="wallet-title" className="text-lg font-semibold">Your wallet is open</h2><p role="status">STECHAD approved the application. The wallet appears here in a moment.</p><Button variant="outline" onClick={reloadStatus}>Show the wallet</Button></section>
      : application.status === "submitted" ? <Submitted {...shared} /> : <ApplicationForm {...shared} />}
  </>;
}
