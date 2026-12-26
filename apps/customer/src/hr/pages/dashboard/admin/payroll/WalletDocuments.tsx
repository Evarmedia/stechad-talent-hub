import { useEffect, useRef, useState } from "react";
import { FileCheck2, Upload } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Progress } from "@stechad/ui/progress";
import api from "@stechad/platform-client/apiService";
import { date } from "@stechad/platform-client/contracts/billing";
import { documentFacts, documentNames, fileSize, type DocumentKind } from "@stechad/platform-client/contracts/payroll";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { notify } from "@stechad/ui/sonner";
import type { StepProps } from "./WalletFields";
import { documentKinds } from "./walletApplication";

const MAX_BYTES = 5 * 1024 * 1024, TYPES = ["application/pdf", "image/jpeg", "image/png"];
const hints: Record<DocumentKind, string> = {
  cac_certificate: "The company's certificate of incorporation.",
  proof_of_address: "Something recent with the company's name and address, such as a utility bill or bank statement.",
  director_id: "The director's passport, driver's licence, national ID card or voter's card.",
};
// The server decides by the file's content. This only saves people from waiting for an upload that can't work.
const problemWith = (file: File) => file.type && !TYPES.includes(file.type) ? "Use a PDF, JPG or PNG file." : !file.size ? "This file is empty." : file.size > MAX_BYTES ? `This file is ${fileSize(file.size)}. The most is 5 MB.` : "";

function DocumentRow({ kind, application, onApplication, onRefused, onUploading }: { kind: DocumentKind; onUploading: (change: 1 | -1) => void } & Pick<StepProps, "application" | "onApplication" | "onRefused">) {
  const [progress, setProgress] = useState<number | null>(null), [removing, setRemoving] = useState(false), [failed, setFailed] = useState(""), [retry, setRetry] = useState<File | null>(null);
  const [over, setOver] = useState(false), [said, setSaid] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const document = application.documents.find(item => item.kind === kind), name = documentNames[kind], id = `wallet-${kind}`, busy = progress !== null || removing;
  const send = async (file?: File) => {
    if (!file || busy) return;
    const problem = problemWith(file); setFailed(problem); setRetry(null); if (problem) return;
    const body = new FormData(); body.append("kind", kind); body.append("file", file);
    setProgress(0); setSaid(`Uploading ${name}…`); onUploading(1);
    try {
      const response = await api.request("payroll/application/documents", { method: "POST", data: body, onUploadProgress: ({ loaded, total }: { loaded: number; total?: number }) => setProgress(total ? Math.min(100, Math.round((loaded / total) * 100)) : 0) });
      onApplication(response.data); setSaid(`${name} added.`);
    } catch (cause) {
      setFailed(getErrorMessage(cause)); setRetry(file); setSaid(""); onRefused(cause);
      // Someone waiting on another step would otherwise submit without the new file.
      if (input.current?.closest("[hidden]")) notify.error(`${name} was not uploaded. Go back to Documents to try again.`);
    } finally { setProgress(null); onUploading(-1); }
  };
  const remove = async () => {
    if (!document || busy) return;
    setRemoving(true); setFailed(""); setRetry(null);
    // The Remove button goes with the document, so focus moves to choosing another.
    try { const response = await api.delete("payroll/application/documents", document.id); onApplication(response.data); setSaid(`${name} removed.`); input.current?.focus(); }
    catch (cause) { setFailed(getErrorMessage(cause)); onRefused(cause); }
    finally { setRemoving(false); }
  };
  return <li className={`space-y-3 rounded-lg border p-4 transition-colors ${over ? "border-primary bg-primary/5" : document ? "" : "border-dashed"}`}
    onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); event.stopPropagation(); setOver(false); void send(event.dataTransfer.files[0]); }}>
    <div><h4 className="text-sm font-semibold">{name}</h4><p id={`${id}-note`} className="mt-0.5 text-sm text-muted-foreground">{hints[kind]}</p></div>
    {document && progress === null && <p className="flex items-start gap-2 text-sm"><FileCheck2 aria-hidden="true" size={18} className="mt-px shrink-0 text-emerald-700" /><span>{documentFacts(document)}. Added {date(document.uploaded_at)}.</span></p>}
    {progress !== null && <div className="space-y-1.5"><Progress value={progress} className="h-2" aria-label={`Uploading ${name}`} /><p aria-hidden="true" className="text-xs tabular-nums text-muted-foreground">{progress < 100 ? `Uploading… ${progress}%` : "Checking the file…"}</p></div>}
    <span role="status" className="sr-only">{said}</span>
    {failed && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{failed}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <div><input ref={input} id={id} type="file" accept={[...TYPES, ".pdf", ".jpg", ".jpeg", ".png"].join(",")} className="peer sr-only" disabled={progress !== null} aria-describedby={`${id}-note${failed ? ` ${id}-error` : ""}`}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void send(file); }} />
        <label htmlFor={id} className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${busy ? "pointer-events-none opacity-50" : ""}`}><Upload aria-hidden="true" size={16} />{document ? "Replace" : "Choose file"}<span className="sr-only">: {name}</span></label></div>
      {retry && !busy && <Button type="button" size="sm" variant="outline" onClick={() => void send(retry)}>Try again<span className="sr-only">: {name}</span></Button>}
      {document && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void remove()}>{removing ? "Removing…" : "Remove"}<span className="sr-only"> {name}</span></Button>}
      {!document && progress === null && <span className="hidden text-xs text-muted-foreground md:inline">or drop it here</span>}
    </div>
  </li>;
}

// Uploads go on while someone works on another step: every step stays on the page, hidden.
export default function WalletDocuments({ application, onApplication, onRefused, onUnsaved, onNext, onBack }: StepProps) {
  const [uploading, setUploading] = useState(0);
  useEffect(() => { onUnsaved("documents", uploading > 0); }, [onUnsaved, uploading]);
  // A file dropped beside a box would otherwise open in this tab and take what was typed with it.
  return <div className="space-y-5" onDragOver={event => event.preventDefault()} onDrop={event => event.preventDefault()}>
    <p className="text-sm text-muted-foreground">PDF, JPG or PNG, up to 5 MB each. Every document is saved as soon as you add it. STECHAD checks them; you can replace one, but not open it again here.</p>
    <ul className="space-y-3">{documentKinds.map(kind => <DocumentRow key={kind} kind={kind} application={application} onApplication={onApplication} onRefused={onRefused} onUploading={change => setUploading(count => count + change)} />)}</ul>
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={onBack}>Back</Button><Button type="button" onClick={onNext}>Continue</Button></div>
  </div>;
}
