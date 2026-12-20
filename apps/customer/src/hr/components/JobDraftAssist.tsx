import { useEffect, useRef, useState } from "react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../hooks/useAuthContext";

export type JobDraft = { description: string; responsibilities: string[]; requirements: string[]; skills: string[] };
export type JobDraftFields = { title: string; company?: string; location?: string; job_type?: string; experience_level?: string; skills?: string[] };

// "Draft with AI" for a job post: shown only when the plan includes AI and the organization hasn't
// turned it off. The draft opens in a preview; nothing changes until the recruiter uses it.
export default function JobDraftAssist({ fields, skillOptions, onUse }: { fields: JobDraftFields; skillOptions?: string[]; onUse: (draft: JobDraft) => void }) {
  const { activeOrganizationId } = useAuthContext();
  const [available, setAvailable] = useState(false), [notes, setNotes] = useState("");
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [draft, setDraft] = useState<JobDraft | null>(null), [error, setError] = useState("");
  const sequence = useRef(0);
  // Drops any draft still on its way, e.g. after Cancel or switching organization.
  const close = () => { sequence.current++; setOpen(false); setBusy(false); };
  useEffect(() => {
    let current = true; setAvailable(false); sequence.current++; setOpen(false); setBusy(false);
    if (activeOrganizationId) void api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/ai`)
      .then(response => { if (current) setAvailable(Boolean(response.data.included && response.data.enabled)); })
      .catch(() => {}); // Without the status, the form simply works without AI.
    return () => { current = false; };
  }, [activeOrganizationId]);
  const generate = async () => {
    const request = ++sequence.current; setBusy(true); setError(""); setDraft(null); setOpen(true);
    try {
      const response = await api.post("jobs/ai/draft", { ...fields, title: fields.title.trim(), notes: notes.trim() || undefined, skill_options: skillOptions });
      if (request === sequence.current) setDraft(response.data);
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  if (!available) return null;
  const hasTitle = Boolean(fields.title.trim());
  return <div className="space-y-2 rounded-md border border-dashed p-3">
    <Label htmlFor="job-draft-notes">Anything to include? (optional)</Label>
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input id="job-draft-notes" value={notes} maxLength={500} placeholder="For example: fintech startup, must know Paystack" onChange={event => setNotes(event.target.value)} />
      <Button type="button" variant="outline" disabled={!hasTitle || busy} aria-describedby="job-draft-hint" onClick={() => void generate()}>Draft with AI</Button>
    </div>
    <p id="job-draft-hint" className="text-xs text-muted-foreground">{hasTitle ? "Drafts the description, responsibilities, requirements and skills from what you've entered. You review it before anything changes." : "Enter a job title first."}</p>
    <Dialog open={open} onOpenChange={next => { if (!next) close(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>AI draft: {fields.title.trim()}</DialogTitle><DialogDescription>AI can get things wrong or miss details. Check the draft and edit it before you post.</DialogDescription></DialogHeader>
        {busy && <p role="status">Drafting…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {draft && <div className="space-y-4 text-sm">
          <section><h3 className="font-semibold">Description</h3>{draft.description.split(/\n+/).map((line, index) => <p key={index} className="mt-1">{line}</p>)}</section>
          {(["responsibilities", "requirements"] as const).map(key => draft[key].length > 0 && <section key={key}><h3 className="font-semibold capitalize">{key}</h3><ul className="mt-1 list-disc space-y-1 pl-5">{draft[key].map(item => <li key={item}>{item}</li>)}</ul></section>)}
          {draft.skills.length > 0 && <section><h3 className="font-semibold">Skills</h3><p className="mt-1">{draft.skills.join(", ")}</p></section>}
        </div>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void generate()}>Try again</Button>
          <Button type="button" disabled={busy || !draft} onClick={() => { if (draft) onUse(draft); setOpen(false); }}>Use this draft</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
