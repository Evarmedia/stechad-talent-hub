import { useId, useState } from "react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import api from "@stechad/platform-client/apiService";
import AiPreviewDialog from "../../components/AiPreviewDialog";
import { useAiAvailable } from "../../hooks/useAiAvailable";
import { useAiRequest } from "../../hooks/useAiRequest";
import { CERTIFICATIONS, LANGUAGES, PROJECT_TYPES, SKILLS } from "./constants";
import { cvPatch, found, isFilled, type CvFields, type CvProfile } from "./cvFill";

const OPTIONS = { specialization: SKILLS, certifications: CERTIFICATIONS.filter(item => item !== "None"), languages: LANGUAGES, project_types: PROJECT_TYPES };
const LABELS: Record<keyof CvFields, string> = { languages: "Languages", specialization: "Specialization", certifications: "Certifications", projectTypes: "Project types", skillLevel: "Skill level", yearsOfExperience: "Years of experience" };

// "Fill from CV" at the start of the language and professional steps: the talent picks their CV
// once (it is also their CV upload), AI suggests those fields, and nothing changes until "Use these".
export default function CvFillAssist({ form, onCvChosen, onUse }: { form: CvFields & { cv: File | null }; onCvChosen: (file: File | null) => void; onUse: (patch: Partial<CvFields>) => void }) {
  const { available, organizationId } = useAiAvailable();
  const { open, busy, result, error, run, close } = useAiRequest<CvProfile>(organizationId);
  const [replace, setReplace] = useState(false);
  const inputId = useId(), hintId = useId();
  if (!available) return null;
  const read = () => {
    const cv = form.cv; if (!cv) return;
    setReplace(false);
    void run(async () => {
      const payload = new FormData();
      payload.append("cv_file", cv); payload.append("options", JSON.stringify(OPTIONS));
      return (await api.post("talents/ai/cv", payload, true)).data as CvProfile;
    });
  };
  const findings = result ? found(result) : {};
  const conflicts = Object.keys(findings).filter(key => isFilled(form[key as keyof CvFields]));
  return <div className="space-y-2 rounded-md border border-dashed p-3">
    <Label htmlFor={inputId}>Fill from your CV (optional)</Label>
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input id={inputId} type="file" accept="application/pdf,.pdf" aria-describedby={hintId} onChange={event => onCvChosen(event.target.files?.[0] ?? null)} />
      <Button type="button" variant="outline" disabled={!form.cv || busy} onClick={read}>Fill from CV</Button>
    </div>
    <p id={hintId} className="text-xs text-muted-foreground">{form.cv ? `${form.cv.name}: this is also your CV upload in the last step.` : "Choose your CV (PDF, up to 2 MB). AI suggests your languages and professional details; you check them before anything changes."}</p>
    <AiPreviewDialog open={open} title="Found in your CV" busy={busy} busyLabel="Reading your CV…" error={error} canUse={result !== null && Object.keys(cvPatch(form, result, replace)).length > 0} onClose={close} onRetry={read}
      onUse={() => { if (result) onUse(cvPatch(form, result, replace)); close(); }}>
      {result && (Object.keys(findings).length === 0
        ? <p className="text-sm">No languages or professional details matching the form's options were found. Fill them in yourself.</p>
        : <div className="space-y-3 text-sm">
          <dl className="space-y-2">{Object.entries(findings).map(([key, value]) => <div key={key}><dt className="font-semibold">{LABELS[key as keyof CvFields]}</dt><dd className={key === "skillLevel" ? "capitalize" : undefined}>{Array.isArray(value) ? value.join(", ") : value}</dd></div>)}</dl>
          {conflicts.length > 0 && <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={replace} onChange={event => setReplace(event.target.checked)} /><span>Replace what I've already filled ({conflicts.map(key => LABELS[key as keyof CvFields].toLowerCase()).join(", ")})</span></label>}
        </div>)}
    </AiPreviewDialog>
  </div>;
}
