import { useState } from "react";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import api from "@stechad/platform-client/apiService";
import AiPreviewDialog from "./AiPreviewDialog";
import { useAiAvailable } from "../hooks/useAiAvailable";
import { useAiRequest } from "../hooks/useAiRequest";

export type BroadcastDraft = { title: string; message: string };

// "Draft with AI" on the HR broadcast form (chunk 14c): a title and message from a short brief, in a preview.
// "Use these" fills the form; nothing is sent until the admin previews and sends it as usual.
export default function BroadcastDraftAssist({ type, onUse }: { type: string; onUse: (draft: BroadcastDraft) => void }) {
  const { available, organizationId } = useAiAvailable();
  const { open, busy, result, error, run, close } = useAiRequest<BroadcastDraft>(organizationId);
  const [brief, setBrief] = useState("");
  if (!available) return null;
  const draft = () => void run(async () => (await api.post("admin/notifications/ai/draft", { brief: brief.trim(), type })).data as BroadcastDraft);
  return <div className="space-y-2 rounded-md border border-dashed p-3">
    <Label htmlFor="broadcast-brief">What is it about?</Label>
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input id="broadcast-brief" value={brief} maxLength={500} placeholder="For example: office closed on Friday for the public holiday" onChange={event => setBrief(event.target.value)} />
      <Button type="button" variant="outline" disabled={!brief.trim() || busy} aria-describedby="broadcast-brief-hint" onClick={draft}>Draft with AI</Button>
    </div>
    <p id="broadcast-brief-hint" className="text-xs text-muted-foreground">Writes a title and message in the tone of the type below. You check them before they go in the form; nothing is sent.</p>
    <AiPreviewDialog open={open} title="AI draft: notification" busy={busy} busyLabel="Drafting…" error={error} canUse={Boolean(result)} onClose={close} onRetry={draft}
      onUse={() => { if (result) onUse(result); close(); }}>
      {result && <div className="space-y-2 rounded-md border p-4">
        <p className="font-semibold">{result.title}</p>
        <p className="whitespace-pre-wrap break-words text-sm">{result.message}</p>
      </div>}
      {result && <p className="mt-3 text-xs text-muted-foreground">Replaces the title and message in the form. Edit them, then preview and send as usual.</p>}
    </AiPreviewDialog>
  </div>;
}
