import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@stechad/ui/button";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAiAvailable } from "../../../hooks/useAiAvailable";

type VettingNotesAnswer = { has_cv: boolean; summary: string; strengths: string[]; missing: string[]; disagreements: string[]; questions: string[] };

// The notes as plain text for the remark box.
const notesText = (notes: VettingNotesAnswer) => [
  notes.summary,
  notes.strengths.length ? `Strengths: ${notes.strengths.join("; ")}` : "",
  notes.missing.length ? `Missing: ${notes.missing.join("; ")}` : "",
  notes.disagreements.length ? `CV and profile disagree: ${notes.disagreements.join("; ")}` : "",
  notes.questions.length ? `To check:\n${notes.questions.map(question => `- ${question}`).join("\n")}` : "",
].filter(Boolean).join("\n");

const Section = ({ title, items }: { title: string; items: string[] }) => items.length ? <div>
  <h4 className="text-sm font-semibold">{title}</h4>
  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{items.map(item => <li key={item}>{item}</li>)}</ul>
</div> : null;

// "Prepare vetting notes": the AI reads the talent's professional profile and CV and prepares notes for
// the admin. Nothing is stored; "Copy to remark" puts them in the remark box. Hidden without AI.
export default function VettingNotes({ talentId, onCopy }: { talentId: string; onCopy: (text: string) => void }) {
  const { available, organizationId } = useAiAvailable();
  const [notes, setNotes] = useState<VettingNotesAnswer | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const sequence = useRef(0);
  // Another talent's or organization's notes never show here.
  useEffect(() => () => { sequence.current++; setNotes(null); setError(""); setBusy(false); }, [talentId, organizationId]);
  if (!available) return null;

  const prepare = async () => {
    const id = ++sequence.current; setBusy(true); setError("");
    try {
      const response = await api.post(`admin/talents/${encodeURIComponent(talentId)}/ai/vetting-notes`, {});
      if (id === sequence.current) setNotes(response.data as VettingNotesAnswer);
    } catch (cause) { if (id === sequence.current) setError(getErrorMessage(cause)); }
    finally { if (id === sequence.current) setBusy(false); }
  };

  return <section aria-label="Vetting notes" className="space-y-3 rounded-md border bg-muted/30 p-3 text-left">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">The AI reads the professional profile{notes?.has_cv === false ? "" : " and CV"}. One AI request; nothing is saved.</p>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void prepare()}>
        <Sparkles className="mr-2 h-4 w-4" aria-hidden />{busy ? "Preparing…" : notes ? "Prepare again" : "Prepare vetting notes"}
      </Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notes && <div className="space-y-3" aria-live="polite">
      {!notes.has_cv && <p className="text-sm text-muted-foreground">No CV to read: notes are from the profile only.</p>}
      {notes.summary && <p className="text-sm">{notes.summary}</p>}
      {notes.disagreements.length > 0 && <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        <h4 className="flex items-center gap-1 text-sm font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden />CV and profile disagree</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{notes.disagreements.map(item => <li key={item}>{item}</li>)}</ul>
      </div>}
      <Section title="Strengths" items={notes.strengths} />
      <Section title="Missing" items={notes.missing} />
      <Section title="Questions to check" items={notes.questions} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">AI can get things wrong. Check with the talent before you rely on it.</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => onCopy(notesText(notes))}>Copy to remark</Button>
      </div>
    </div>}
  </section>;
}
